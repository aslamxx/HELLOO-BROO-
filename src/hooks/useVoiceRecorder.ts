import { useCallback, useRef, useState } from 'react';
import { buildPrivacyRequestHeaders, loadPrivacySettings } from '../services/privateVault';

interface UseVoiceRecorderOptions {
  onTranscript: (transcript: string) => void;
}

export function useVoiceRecorder({ onTranscript }: UseVoiceRecorderOptions) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const toggleRecording = useCallback(async () => {
    setError(null);
    const privacy = loadPrivacySettings();
    if (privacy.posture === 'airgapped_local') {
      setError('Cloud voice note transcription is blocked in Air-Gapped Local Mode. Use typing or Always-On local wake word.');
      return;
    }
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = String(reader.result || '');
              resolve(res.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Failed to encode audio clip.'));
            reader.readAsDataURL(blob);
          });

          const latestPrivacy = loadPrivacySettings();
          if (latestPrivacy.posture === 'airgapped_local') {
            throw new Error('Blocked: Air-Gapped Local Mode does not upload audio clips.');
          }
          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...buildPrivacyRequestHeaders(latestPrivacy),
            },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = (await resp.json()) as { transcript?: string; error?: string };
          if (!resp.ok) throw new Error(data.error || 'Audio transcription failed.');
          if (data.transcript) {
            onTranscript(data.transcript);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Transcription error.');
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      setError('Allow microphone access to record a voice note.');
    }
  }, [recording, onTranscript]);

  return {
    recording,
    transcribing,
    error,
    toggleRecording,
  };
}

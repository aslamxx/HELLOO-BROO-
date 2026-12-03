import React, { useState } from 'react';
import { ExternalLink, Globe, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  loadWebSkills,
  saveWebSkills,
  validateSafeHttpsUrl,
  type WebSkillItem,
} from '../services/deviceBridge';
import { SkillsPortalEmblem } from './StudioEmblems';

interface SkillsPortalModalProps {
  open: boolean;
  onClose: () => void;
}

export const SkillsPortalModal: React.FC<SkillsPortalModalProps> = ({ open, onClose }) => {
  const [skills, setSkills] = useState<WebSkillItem[]>(() => loadWebSkills());
  const [activeSkill, setActiveSkill] = useState<WebSkillItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  if (!open) return null;

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const check = validateSafeHttpsUrl(newUrl);
    if (!check.valid || !check.normalized) {
      setUrlError(check.error || 'Enter a valid https:// URL.');
      return;
    }
    const cleanName = newName.trim().slice(0, 40) || new URL(check.normalized).hostname;
    const item: WebSkillItem = {
      id: `skill-${Date.now().toString(36)}`,
      name: cleanName,
      subtitle: new URL(check.normalized).hostname,
      url: check.normalized,
      category: 'custom',
      isCustom: true,
    };
    const next = [item, ...skills];
    setSkills(next);
    saveWebSkills(next);
    setNewName('');
    setNewUrl('');
    setShowAdd(false);
    setActiveSkill(item);
  };

  const handleRemoveSkill = (id: string) => {
    const next = skills.filter((s) => s.id !== id);
    setSkills(next);
    saveWebSkills(next);
    if (activeSkill?.id === id) setActiveSkill(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Embedded Web Skills Portal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/78"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[82dvh] rounded-2xl obsidian-card flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#D946EF]/18 border border-[#F472B6]/40 text-[#F472B6] flex items-center justify-center shrink-0">
              <SkillsPortalEmblem className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#FFF5FC] truncate">
                Web Skills Portal
              </h2>
              <p className="text-[11px] text-[#B5AFC9] truncate">
                Launch smart-home dashboards & HTTPS web apps inside EON
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="min-h-[36px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#FFF5FC] flex items-center gap-1.5 whitespace-nowrap touch-manipulation"
            >
              <Plus className="w-3.5 h-3.5 text-[#F472B6]" />
              <span>Add Skill</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Web Skills Portal"
              className="w-9 h-9 rounded-lg hover:bg-white/10 text-[#C7C3D8] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Add Custom HTTPS Skill Form */}
        {showAdd && (
          <form
            onSubmit={handleAddSkill}
            className="shrink-0 px-5 py-3.5 border-b border-white/10 bg-[#0C0A15] space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Skill name (e.g. Home Assistant)"
                className="sm:col-span-4 min-h-[38px] px-3 rounded-xl bg-[#07060D] border border-white/12 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none focus:border-[#F472B6]/60"
              />
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://..."
                className="sm:col-span-6 min-h-[38px] px-3 rounded-xl bg-[#07060D] border border-white/12 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none focus:border-[#F472B6]/60"
              />
              <button
                type="submit"
                className="sm:col-span-2 min-h-[38px] rounded-xl uai-btn-primary text-xs font-semibold whitespace-nowrap touch-manipulation"
              >
                Add
              </button>
            </div>
            {urlError && <p className="text-xs text-[#FDA4AF]">{urlError}</p>}
          </form>
        )}

        {/* Body: Sidebar + Sandboxed Viewer */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          <div className="sm:w-64 shrink-0 border-b sm:border-b-0 sm:border-r border-white/10 p-3 overflow-y-auto custom-scroll space-y-1.5">
            {skills.map((skill) => {
              const selected = activeSkill?.id === skill.id;
              return (
                <div
                  key={skill.id}
                  className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-[#D946EF]/18 border-[#F472B6]/50'
                      : 'bg-white/3 border-white/8 hover:border-white/18'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSkill(skill)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p className="text-xs font-semibold text-[#FFF5FC] truncate">{skill.name}</p>
                    <p className="text-[11px] text-[#9B95B3] truncate">{skill.subtitle}</p>
                  </button>
                  {skill.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill.id)}
                      aria-label={`Remove ${skill.name}`}
                      className="w-7 h-7 rounded-lg hover:bg-[#F43F5E]/15 text-[#9B95B3] hover:text-[#FDA4AF] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 flex flex-col bg-[#08070F]">
            {activeSkill ? (
              <>
                <div className="shrink-0 px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-[#C7C3D8]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />
                    <span className="truncate font-mono-tabular">{activeSkill.url}</span>
                  </div>
                  <a
                    href={activeSkill.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[32px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#FFF5FC] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>Open Tab</span>
                    <ExternalLink className="w-3 h-3 text-[#F472B6]" />
                  </a>
                </div>
                <div className="flex-1 min-h-0 relative">
                  <iframe
                    key={activeSkill.id}
                    src={activeSkill.url}
                    title={activeSkill.name}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    referrerPolicy="no-referrer"
                    className="w-full h-full border-0 bg-[#0A0912]"
                  />
                  <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
                    <span className="pointer-events-auto px-3 py-1.5 rounded-lg bg-[#110E1C]/92 border border-white/12 text-[11px] text-[#C7C3D8]">
                      If a site blocks embedding, use{' '}
                      <a
                        href={activeSkill.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#F9A8D4] underline"
                      >
                        Open Tab
                      </a>
                      .
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#D946EF]/15 border border-[#F472B6]/35 text-[#F472B6] flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
                <h3 className="font-display text-sm font-semibold text-[#FFF5FC]">
                  Select a Web Skill
                </h3>
                <p className="text-xs text-[#9B95B3] max-w-xs">
                  Pick a portal on the left or add any HTTPS web app URL for instant access alongside EON.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import { ArrowUpRight, Mail, Phone, X } from 'lucide-react';
import { RESUME } from '../data/resume';

type TabKey = 'profile' | 'achievements' | 'contact';

interface MenuDrawerProps {
  open: boolean;
  initialTab?: TabKey;
  onClose: () => void;
  onNavigate: (hash: string) => void;
}

export function MenuDrawer({ open, initialTab = 'profile', onClose, onNavigate }: MenuDrawerProps) {
  const [tab, setTab] = useState<TabKey>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-[#120c07]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Portfolio menu and resume"
      onClick={onClose}
    >
      <div
        className="relative h-full w-full max-w-2xl overflow-y-auto bg-[#120c07] text-[#f0e2d4] px-6 py-8 md:px-12 md:py-10 shadow-2xl border-l border-[#f0e2d4]/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#f0e2d4]/15 pb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#c9926a]">
              {RESUME.location}
            </p>
            <h2
              className="mt-1 text-3xl md:text-4xl font-semibold uppercase tracking-tight text-[#f0e2d4]"
              style={{ fontFamily: 'var(--serif)' }}
            >
              {RESUME.fullName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#f0e2d4]/40 text-[#f0e2d4] transition-colors hover:bg-[#f0e2d4]/15 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section jump links */}
        <nav className="mt-6 flex flex-wrap items-center gap-6 text-[11px] uppercase tracking-[0.08em]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('#top');
            }}
            className="border-b border-transparent pb-1 text-[#f0e2d4]/80 hover:border-[#c9926a] hover:text-[#f0e2d4] cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('#skills');
            }}
            className="border-b border-transparent pb-1 text-[#f0e2d4]/80 hover:border-[#c9926a] hover:text-[#f0e2d4] cursor-pointer"
          >
            Skills
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('#projects');
            }}
            className="border-b border-transparent pb-1 text-[#f0e2d4]/80 hover:border-[#c9926a] hover:text-[#f0e2d4] cursor-pointer"
          >
            Projects
          </button>
          <a
            href={RESUME.resumePdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 border-b border-[#c9926a]/60 pb-1 text-[#c9926a] hover:text-[#f0e2d4]"
          >
            Resume PDF
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </nav>

        {/* Functional tabs */}
        <div className="mt-8 flex items-center gap-6 border-b border-[#f0e2d4]/15 text-[11px] uppercase tracking-[0.08em]">
          {(
            [
              { id: 'profile', label: 'Skills & Education' },
              { id: 'achievements', label: 'Awards & Certs' },
              { id: 'contact', label: 'Contact' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`pb-3 transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                tab === item.id
                  ? 'border-[#c9926a] text-[#f0e2d4]'
                  : 'border-transparent text-[#f0e2d4]/55 hover:text-[#f0e2d4]/90'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-8 space-y-8 text-[#f0e2d4]">
          {tab === 'profile' && (
            <>
              <div>
                <h3
                  className="text-2xl font-semibold uppercase text-[#f0e2d4]"
                  style={{ fontFamily: 'var(--serif)' }}
                >
                  Technical Skills
                </h3>
                <div className="mt-4 divide-y divide-[#f0e2d4]/12">
                  {RESUME.skillGroups.map((group) => (
                    <div key={group.label} className="py-3.5">
                      <p className="text-[11px] uppercase tracking-[0.08em] text-[#c9926a]">
                        {group.label}
                      </p>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#f0e2d4]/90 font-sans">
                        {group.items}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3
                  className="text-2xl font-semibold uppercase text-[#f0e2d4]"
                  style={{ fontFamily: 'var(--serif)' }}
                >
                  Education
                </h3>
                <div className="mt-4 divide-y divide-[#f0e2d4]/12">
                  {RESUME.education.map((edu) => (
                    <div key={edu.school} className="py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[14px] font-medium text-[#f0e2d4] font-sans">
                          {edu.school}
                        </p>
                        <p className="text-[11px] uppercase tracking-[0.06em] text-[#c9926a] tabular-nums">
                          {edu.period}
                        </p>
                      </div>
                      <p className="mt-1 text-[13px] text-[#f0e2d4]/85 font-sans">
                        {edu.degree}
                      </p>
                      <p className="mt-1 text-[12px] text-[#f0e2d4]/70 font-sans tabular-nums">
                        {edu.score} · {edu.place}
                      </p>
                      {'extra' in edu && edu.extra && (
                        <p className="mt-2 text-[12px] leading-relaxed text-[#f0e2d4]/65 font-sans">
                          {edu.extra}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'achievements' && (
            <>
              <div>
                <h3
                  className="text-2xl font-semibold uppercase text-[#f0e2d4]"
                  style={{ fontFamily: 'var(--serif)' }}
                >
                  Achievements & Awards
                </h3>
                <div className="mt-4 divide-y divide-[#f0e2d4]/12">
                  {RESUME.achievements.map((ach) => (
                    <div key={ach.title} className="py-4">
                      <p className="text-[14px] font-medium text-[#f0e2d4] font-sans">
                        {ach.title}
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#f0e2d4]/78 font-sans">
                        {ach.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3
                  className="text-2xl font-semibold uppercase text-[#f0e2d4]"
                  style={{ fontFamily: 'var(--serif)' }}
                >
                  Certifications
                </h3>
                <ul className="mt-4 divide-y divide-[#f0e2d4]/12">
                  {RESUME.certifications.map((cert) => (
                    <li
                      key={cert}
                      className="py-3 text-[13px] leading-relaxed text-[#f0e2d4]/88 font-sans"
                    >
                      {cert}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {tab === 'contact' && (
            <div className="space-y-6">
              <p className="text-[13px] leading-relaxed text-[#f0e2d4]/82 font-sans">
                Information Science & Engineering undergraduate at SJB Institute of Technology, Bengaluru (2023–2027). Reach out via email, phone, or developer profiles below.
              </p>

              <div className="divide-y divide-[#f0e2d4]/15">
                <a
                  href={`mailto:${RESUME.email}`}
                  className="flex items-center justify-between gap-4 py-4 text-[#f0e2d4] transition-colors hover:text-[#c9926a]"
                >
                  <span className="inline-flex items-center gap-3 text-[13px] font-sans">
                    <Mail className="h-4 w-4 text-[#c9926a]" />
                    {RESUME.email}
                  </span>
                  <ArrowUpRight className="h-4 w-4 opacity-70" />
                </a>

                <a
                  href={`tel:${RESUME.phone.replace(/\s+/g, '')}`}
                  className="flex items-center justify-between gap-4 py-4 text-[#f0e2d4] transition-colors hover:text-[#c9926a]"
                >
                  <span className="inline-flex items-center gap-3 text-[13px] font-sans tabular-nums">
                    <Phone className="h-4 w-4 text-[#c9926a]" />
                    {RESUME.phone}
                  </span>
                  <ArrowUpRight className="h-4 w-4 opacity-70" />
                </a>

                <a
                  href={RESUME.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-4 py-4 text-[#f0e2d4] transition-colors hover:text-[#c9926a]"
                >
                  <span className="text-[12px] uppercase tracking-[0.06em]">
                    GitHub — pravallikam31-spec
                  </span>
                  <ArrowUpRight className="h-4 w-4 opacity-70" />
                </a>

                <a
                  href={RESUME.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-4 py-4 text-[#f0e2d4] transition-colors hover:text-[#c9926a]"
                >
                  <span className="text-[12px] uppercase tracking-[0.06em]">
                    LinkedIn — Pravallika M
                  </span>
                  <ArrowUpRight className="h-4 w-4 opacity-70" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

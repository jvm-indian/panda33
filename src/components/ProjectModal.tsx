import { useEffect } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { ASSETS, type ProjectItem } from '../data/resume';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120c07]/80 p-4 md:p-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={project.title}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden bg-[#edd9cf] text-[#1c120a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative h-56 md:h-64 w-full bg-[#29190c]"
          style={{
            backgroundImage: `url("${ASSETS.cards}")`,
            backgroundSize: '204% 204%',
            backgroundPosition: project.bgPosition,
            backgroundRepeat: 'no-repeat',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#120c07]/90 via-[#120c07]/35 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-[#f0e2d4]/60 bg-[#120c07]/50 text-[#f0e2d4] transition-colors hover:bg-[#120c07]/85 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute bottom-5 left-6 right-6 text-[#f0e2d4]">
            <p className="text-[11px] uppercase tracking-[0.09em] text-[#c9926a]">
              {project.category}
            </p>
            <h3
              className="mt-1 text-3xl md:text-4xl font-semibold uppercase tracking-tight leading-none"
              style={{ fontFamily: 'var(--serif)' }}
            >
              {project.title}
            </h3>
          </div>
        </div>

        <div className="p-6 md:p-8 space-y-5">
          <ul className="space-y-3 font-sans text-[14px] md:text-[15px] leading-relaxed text-[#29190c]">
            {project.bullets.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6d4638]" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#3a2618]/18 pt-5">
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#1c120a] px-5 py-2.5 text-[11px] uppercase tracking-[0.08em] text-[#f0e2d4] transition-colors hover:bg-[#3a2618]"
            >
              View on GitHub
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="text-[11px] uppercase tracking-[0.08em] text-[#3a2618] underline-offset-4 hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

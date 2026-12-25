import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { ASSETS, PROJECTS, RESUME, type ProjectItem } from './data/resume';
import {
  buildBandStripTexture,
  buildWordmarkTexture,
  makeSeededRand,
  slatCanvas,
  type SlatController,
  type SlatLayer,
} from './lib/slatCanvas';
import { MenuDrawer } from './components/MenuDrawer';
import { ProjectModal } from './components/ProjectModal';

gsap.registerPlugin(ScrollTrigger, CustomEase, SplitText);
gsap.config({ nullTargetWarn: false });

const BP = 992;
const DUR_L = 1.2;
const STAGGER = 0.1;

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
};

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  cropTopRatio = 0,
  cropHeightRatio = 1
) {
  const sy = sh * cropTopRatio;
  const sH = sh * cropHeightRatio;
  const sAspect = sw / sH;
  const dAspect = dw / dh;
  let sx = 0;
  let cW = sw;
  let cY = sy;
  let cH = sH;
  if (sAspect > dAspect) {
    cW = sH * dAspect;
    sx = (sw - cW) * 0.5;
  } else {
    cH = sw / dAspect;
    cY = sy + (sH - cH) * 0.5;
  }
  ctx.drawImage(source, sx, cY, cW, cH, 0, 0, dw, dh);
}

// Convert 1440×900 design coordinates to % of viewport
function rectPct(x: number, y: number, w: number, h: number, vw: number, vh: number) {
  const u = Math.min(vw / 1440, vh / 900);
  const ox = (vw - 1440 * u) * 0.5;
  const oy = (vh - 900 * u) * 0.5;
  return {
    x: `${(((ox + x * u) / vw) * 100).toFixed(3)}%`,
    y: `${(((oy + y * u) / vh) * 100).toFixed(3)}%`,
    width: `${(((w * u) / vw) * 100).toFixed(3)}%`,
    height: `${(((h * u) / vh) * 100).toFixed(3)}%`,
  };
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<'profile' | 'achievements' | 'contact'>('profile');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [soundOff, setSoundOff] = useState(false);
  const [onLightSection, setOnLightSection] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Canvas & element refs
  const heroAreaRef = useRef<HTMLElement>(null);
  const heroWrapRef = useRef<HTMLDivElement>(null);
  const heroOverlayRef = useRef<HTMLDivElement>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement>(null);
  const heroLabelRef = useRef<HTMLDivElement>(null);
  const wordmarkWrapRef = useRef<HTMLDivElement>(null);
  const wordmarkCanvasRef = useRef<HTMLCanvasElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const badgeRef = useRef<HTMLAnchorElement>(null);
  const infoRowRef = useRef<HTMLDivElement>(null);
  const introBgCanvasRef = useRef<HTMLCanvasElement>(null);
  const introOverCanvasRef = useRef<HTMLCanvasElement>(null);

  const skillsSectionRef = useRef<HTMLElement>(null);
  const skillsCanvasRef = useRef<HTMLCanvasElement>(null);
  const skillsQuoteRef = useRef<HTMLParagraphElement>(null);
  const skillsLabelRef = useRef<HTMLSpanElement>(null);
  const bandCanvasRef = useRef<HTMLCanvasElement>(null);

  const projectsSectionRef = useRef<HTMLElement>(null);
  const projectsCanvasRef = useRef<HTMLCanvasElement>(null);
  const whyTitleBlockRef = useRef<HTMLDivElement>(null);
  const whyKickerRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleNavigate = useCallback((hash: string) => {
    const id = hash.replace('#', '');
    if (id === 'top' || !id) {
      if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.6 });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.6 });
      else el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    let wasDesktop = window.innerWidth >= BP;
    const onResizeBp = () => {
      const nowDesktop = window.innerWidth >= BP;
      if (nowDesktop !== wasDesktop) {
        wasDesktop = nowDesktop;
        window.location.reload();
      }
    };
    window.addEventListener('resize', onResizeBp);
    return () => window.removeEventListener('resize', onResizeBp);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desktop = window.innerWidth >= BP;

    const easeInOut = CustomEase.create('InOut', '0.76,0,0.24,1');
    const easeOut = CustomEase.create('Out', '0.25,1,0.5,1');
    CustomEase.create('In', '0.5,0,0.75,0');

    let destroyed = false;
    const slatControllers: SlatController[] = [];
    const blobUrls: string[] = [];
    const splitInstances: SplitText[] = [];
    const observers: IntersectionObserver[] = [];
    const cleanups: Array<() => void> = [];
    const ctx = gsap.context(() => {}, rootRef);

    // Pause/resume Lenis while a modal/drawer is open handled via effect? No, direct scroll lock via body
    let lenis: Lenis | null = null;
    let tickerFn: ((t: number) => void) | null = null;

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.2,
        smoothWheel: true,
        touchMultiplier: 2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        infinite: false,
        autoRaf: false,
      });
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      tickerFn = (t: number) => {
        lenis?.raf(t * 1000);
      };
      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);
    }

    // Track when projects section is in view to tint equalizer bars ink-colored
    if (projectsSectionRef.current) {
      const soundIo = new IntersectionObserver(
        (entries) => {
          setOnLightSection(entries.some((e) => e.isIntersecting));
        },
        { rootMargin: '-45% 0px -10% 0px' }
      );
      soundIo.observe(projectsSectionRef.current);
      observers.push(soundIo);
    }

    const waitFonts = async () => {
      try {
        await Promise.race([
          Promise.all([
            document.fonts.load('700 100px Syncopate'),
            document.fonts.load('600 40px "Cormorant Garamond"'),
            document.fonts.load('20px "Krona One"'),
          ]),
          new Promise((res) => setTimeout(res, 2500)),
        ]);
      } catch {
        // Proceed gracefully if font API throws
      }
    };

    // 1. initScrollVideo
    const initScrollVideo = () => {
      const canvas = heroCanvasRef.current;
      const area = heroAreaRef.current;
      if (!desktop || !canvas || !area) return;

      const cctx = canvas.getContext('2d');
      if (!cctx) return;

      const resizeCanvas = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      };
      resizeCanvas();

      // Immediate poster plate (crop 40/2048 top, 1152/2048 tall)
      const poster = new Image();
      poster.crossOrigin = 'anonymous';
      poster.onload = () => {
        if (destroyed) return;
        drawCover(
          cctx,
          poster,
          poster.naturalWidth,
          poster.naturalHeight,
          canvas.width,
          canvas.height,
          40 / 2048,
          1152 / 2048
        );
      };
      poster.src = ASSETS.plate1400;

      if (reduced) return;

      const TOTAL_FRAMES = 120;
      const frames: Array<HTMLImageElement | null> = new Array(TOTAL_FRAMES).fill(null);
      let currentTarget = 0;

      const paintNearest = (idx: number) => {
        const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(idx)));
        let found = frames[clamped];
        if (!found) {
          for (let d = 1; d < TOTAL_FRAMES; d++) {
            if (clamped - d >= 0 && frames[clamped - d]) {
              found = frames[clamped - d];
              break;
            }
            if (clamped + d < TOTAL_FRAMES && frames[clamped + d]) {
              found = frames[clamped + d];
              break;
            }
          }
        }
        if (found && found.complete && found.naturalWidth > 0) {
          drawCover(cctx, found, found.naturalWidth, found.naturalHeight, canvas.width, canvas.height);
        } else if (poster.complete && poster.naturalWidth > 0) {
          drawCover(
            cctx,
            poster,
            poster.naturalWidth,
            poster.naturalHeight,
            canvas.width,
            canvas.height,
            40 / 2048,
            1152 / 2048
          );
        }
      };

      const onResize = () => {
        resizeCanvas();
        paintNearest(currentTarget);
      };
      window.addEventListener('resize', onResize);
      cleanups.push(() => window.removeEventListener('resize', onResize));

      // Frame-grabbing video element
      const video = document.createElement('video') as VideoWithRVFC;
      video.src = ASSETS.dolly;
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';
      video.preload = 'auto';

      const grabCanvas = document.createElement('canvas');
      const gctx = grabCanvas.getContext('2d');
      let grabbing = true;

      const grabFrame = (_now: number, meta: { mediaTime: number }) => {
        if (destroyed || !grabbing) return;
        const idx = Math.round(meta.mediaTime * 24);
        if (idx >= 0 && idx < TOTAL_FRAMES && !frames[idx] && gctx && video.videoWidth > 0) {
          if (grabCanvas.width !== video.videoWidth || grabCanvas.height !== video.videoHeight) {
            grabCanvas.width = video.videoWidth;
            grabCanvas.height = video.videoHeight;
          }
          gctx.drawImage(video, 0, 0);
          grabCanvas.toBlob(
            (blob) => {
              if (!blob || destroyed) return;
              const url = URL.createObjectURL(blob);
              blobUrls.push(url);
              const img = new Image();
              img.onload = () => {
                if (destroyed) return;
                frames[idx] = img;
                if (Math.abs(idx - currentTarget) <= 1) paintNearest(currentTarget);
              };
              img.src = url;
            },
            'image/jpeg',
            0.9
          );
        }
        if (idx >= TOTAL_FRAMES - 1) {
          grabbing = false;
          video.pause();
          return;
        }
        if (video.requestVideoFrameCallback) {
          video.requestVideoFrameCallback(grabFrame);
        }
      };

      video.addEventListener('canplay', () => {
        if (destroyed || !grabbing) return;
        if (video.requestVideoFrameCallback) {
          video.requestVideoFrameCallback(grabFrame);
          video.play().catch(() => {});
        }
      }, { once: true });
      video.addEventListener('ended', () => {
        grabbing = false;
      });

      const state = { f: 0 };
      ctx.add(() => {
        gsap.to(state, {
          f: TOTAL_FRAMES - 1,
          snap: 'f',
          ease: 'none',
          scrollTrigger: {
            trigger: area,
            start: 'top top',
            end: '75% bottom',
            scrub: 0.25,
          },
          onUpdate: () => {
            currentTarget = state.f;
            paintNearest(state.f);
          },
        });
      });

      cleanups.push(() => {
        grabbing = false;
        video.pause();
        video.removeAttribute('src');
        video.load();
      });
    };

    // 2. initHeroMotion + dripping wordmark
    const initHeroMotion = () => {
      const wmCanvas = wordmarkCanvasRef.current;
      if (wmCanvas) {
        const cols = desktop ? 240 : 150;
        const wmTex = buildWordmarkTexture(RESUME.wordmark, cols);
        const wmLayer: SlatLayer = {
          type: 'canvas',
          el: wmTex,
          config: {
            xSquares: cols,
            ySquares: 60,
            blackPoint: 255,
            whitePoint: reduced ? 0 : 255.5,
            bgOpacity: 0,
            fillOpacity: 1,
          },
        };
        const ctrl = slatCanvas(wmCanvas, [wmLayer], {
          bg: '#120c07',
          fill: '#f0e2d4',
          bgTransparent: true,
        });
        slatControllers.push(ctrl);

        if (!reduced) {
          ctx.add(() => {
            gsap.to(wmLayer.config, {
              whitePoint: 0,
              duration: 1.6,
              delay: 0.35,
              ease: easeOut,
              onUpdate: () => ctrl.render(),
            });
          });
        }
      }

      if (reduced) return;

      ctx.add(() => {
        // Load-in label word pop
        if (heroLabelRef.current) {
          const split = SplitText.create(heroLabelRef.current, { type: 'words' });
          splitInstances.push(split);
          gsap.from(split.words, {
            scale: 0,
            opacity: 0,
            yPercent: gsap.utils.wrap([-150, 75, -75, 150]),
            duration: DUR_L,
            delay: 0.25,
            stagger: { each: 0.025, from: 'random' },
            ease: easeOut,
          });
        }

        // Nav and info row reveal
        if (navRef.current) {
          gsap.from(navRef.current.querySelectorAll('.nav-reveal'), {
            yPercent: 60,
            opacity: 0,
            duration: DUR_L,
            delay: 0.3,
            stagger: STAGGER,
            ease: easeOut,
          });
        }
        if (infoRowRef.current) {
          gsap.from(infoRowRef.current.querySelectorAll('.hero-info-col'), {
            yPercent: 60,
            opacity: 0,
            duration: DUR_L,
            delay: 0.3,
            stagger: STAGGER,
            ease: easeOut,
          });
        }

        // Badge reveal
        if (badgeRef.current) {
          gsap.from(badgeRef.current, {
            scale: 0,
            rotation: -25,
            opacity: 0,
            duration: DUR_L,
            delay: 0.5,
            ease: easeOut,
          });
        }

        const area = heroAreaRef.current;
        if (!area) return;

        if (desktop) {
          gsap.to([heroLabelRef.current, wordmarkWrapRef.current], {
            yPercent: -100,
            scale: 0.5,
            opacity: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: area,
              start: 'top top',
              end: '50% bottom',
              scrub: 0.25,
            },
          });

          const shrinkTl = gsap.timeline({
            scrollTrigger: {
              trigger: area,
              start: '70% bottom',
              end: 'bottom bottom',
              scrub: 1,
            },
          });
          shrinkTl.to(heroWrapRef.current, { scale: 0.3, ease: easeOut, duration: 1 }, 0);
          shrinkTl.to(heroOverlayRef.current, { opacity: 0, ease: 'none', duration: 0.33 }, 0);
        } else {
          gsap.to([heroLabelRef.current, wordmarkWrapRef.current], {
            yPercent: -60,
            opacity: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: area,
              start: 'top top',
              end: '50% bottom',
              scrub: 0.25,
            },
          });
          gsap.to(heroWrapRef.current, {
            scale: 0.55,
            ease: easeOut,
            scrollTrigger: {
              trigger: area,
              start: '50% bottom',
              end: 'bottom bottom',
              scrub: 1,
            },
          });
        }
      });
    };

    // 3. initScenes (.intro-bg, .intro-over, #skills, .band-strip)
    const initScenes = () => {
      const area = heroAreaRef.current;

      // .intro-over (transparent canvas above shrinking hero window z:1)
      if (introOverCanvasRef.current && area) {
        const hillsLayer: SlatLayer = {
          type: 'image',
          src: ASSETS.hills,
          cut: 0.003,
          config: {
            x: '0%',
            y: '40%',
            width: '100%',
            height: '60%',
            blackPoint: 25,
            whitePoint: 200,
            bgOpacity: 0,
          },
        };
        const hutsLayer: SlatLayer = {
          type: 'image',
          src: ASSETS.huts,
          config: {
            x: '56%',
            y: '66%',
            width: '14%',
            height: '12%',
            blackPoint: 25,
            whitePoint: 200,
            bgOpacity: 0,
          },
        };
        const herdLayer: SlatLayer = {
          type: 'video',
          src: ASSETS.herd,
          loop: true,
          config: {
            x: '0%',
            y: '72%',
            width: '72%',
            height: '32%',
            blackPoint: 15,
            whitePoint: 255,
            xSquares: 200,
            ySquares: 150,
            bgOpacity: 0,
          },
        };
        const egretsLayer: SlatLayer = {
          type: 'video',
          src: ASSETS.egrets,
          loop: true,
          config: {
            x: '-33.33%',
            y: '30%',
            width: desktop ? '33.33%' : '66.66%',
            height: desktop ? '33.33vw' : '66.66vw',
            blackPoint: 255,
            whitePoint: 0,
            xSquares: 140,
            ySquares: 140,
            bgOpacity: 0,
          },
        };

        const overLayers: SlatLayer[] = [hillsLayer, hutsLayer];
        let cloudLayer: SlatLayer | null = null;
        if (desktop) {
          overLayers.push({
            type: 'image',
            src: ASSETS.acacia,
            config: {
              x: '70%',
              y: '42%',
              width: '43.5%',
              height: '52%',
              blackPoint: 55,
              whitePoint: 175,
              xSquares: 150,
              ySquares: 100,
              bgOpacity: 0,
            },
          });
          cloudLayer = {
            type: 'image',
            src: ASSETS.cloud,
            config: {
              x: '5%',
              y: '25%',
              width: '65%',
              height: '45vw',
              gamma: 0.55,
              blackPoint: 25,
              whitePoint: 255,
              bgOpacity: 0,
            },
          };
          overLayers.push(herdLayer, cloudLayer, egretsLayer);
        } else {
          overLayers.push(herdLayer, egretsLayer);
        }

        const overCtrl = slatCanvas(introOverCanvasRef.current, overLayers, {
          bg: '#c09272',
          fill: '#120c07',
          bgTransparent: true,
        });
        slatControllers.push(overCtrl);

        if (!reduced) {
          ctx.add(() => {
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: introOverCanvasRef.current,
                  start: '50% bottom',
                  end: 'bottom top',
                  scrub: true,
                },
              })
              .to(hillsLayer.config, { blackPoint: 45, whitePoint: 175, ease: 'none' }, 0)
              .to(hutsLayer.config, { blackPoint: 75, whitePoint: 150, ease: 'none' }, 0);

            if (cloudLayer) {
              const cloudState = { x: 5 };
              gsap.to(cloudState, {
                x: -30,
                ease: 'none',
                scrollTrigger: {
                  trigger: introOverCanvasRef.current,
                  start: 'top bottom',
                  end: 'bottom 50%',
                  scrub: true,
                },
                onUpdate: () => {
                  if (cloudLayer) cloudLayer.config.x = `${cloudState.x}%`;
                },
              });
            }

            const egState = { x: -33.33 };
            const egTl = gsap.timeline({
              repeat: -1,
              delay: 5,
              repeatDelay: 5,
              paused: true,
            });
            egTl.fromTo(
              egState,
              { x: -33.33 },
              {
                x: 100,
                duration: 5,
                ease: 'none',
                onUpdate: () => {
                  egretsLayer.config.x = `${egState.x}%`;
                },
              }
            );
            const egIo = new IntersectionObserver((entries) => {
              if (entries.some((e) => e.isIntersecting)) egTl.play();
              else egTl.pause();
            });
            if (introOverCanvasRef.current) egIo.observe(introOverCanvasRef.current);
            observers.push(egIo);
          });
        } else {
          hillsLayer.config.blackPoint = 45;
          hillsLayer.config.whitePoint = 175;
          hutsLayer.config.blackPoint = 75;
          hutsLayer.config.whitePoint = 150;
          egretsLayer.config.x = '32%';
        }
      }

      // .intro-bg (desktop only, sand background behind shrinking hero z:1)
      if (desktop && introBgCanvasRef.current) {
        const bgCloud: SlatLayer = {
          type: 'image',
          src: ASSETS.cloud,
          flipX: true,
          config: {
            x: '30%',
            y: '0%',
            width: '65%',
            height: '45vw',
            gamma: 0.55,
            blackPoint: 25,
            whitePoint: 255,
            bgOpacity: 0,
          },
        };
        const bgEgrets: SlatLayer = {
          type: 'video',
          src: ASSETS.egrets,
          loop: true,
          config: {
            x: '-33.33%',
            y: '0%',
            width: '33.33%',
            height: '33.33vw',
            blackPoint: 255,
            whitePoint: 0,
            xSquares: 140,
            ySquares: 140,
            bgOpacity: 0,
          },
        };
        const bgCtrl = slatCanvas(
          introBgCanvasRef.current,
          [
            {
              type: 'image',
              src: ASSETS.ridge,
              config: {
                x: '0%',
                y: '45%',
                width: '100%',
                height: '60%',
                blackPoint: 0,
                whitePoint: 255,
                bgOpacity: 0,
              },
            },
            bgCloud,
            bgEgrets,
          ],
          { bg: '#c09272', fill: '#120c07' }
        );
        slatControllers.push(bgCtrl);

        if (!reduced) {
          ctx.add(() => {
            const cState = { x: 30 };
            gsap.to(cState, {
              x: 60,
              ease: 'none',
              scrollTrigger: {
                trigger: introBgCanvasRef.current,
                start: 'top bottom',
                end: 'bottom 50%',
                scrub: true,
              },
              onUpdate: () => {
                bgCloud.config.x = `${cState.x}%`;
              },
            });

            const bEgState = { x: -33.33 };
            const bEgTl = gsap.timeline({ repeat: -1, delay: 5, repeatDelay: 5, paused: true });
            bEgTl.fromTo(
              bEgState,
              { x: -33.33 },
              {
                x: 100,
                duration: 5,
                ease: 'none',
                onUpdate: () => {
                  bgEgrets.config.x = `${bEgState.x}%`;
                },
              }
            );
            const bIo = new IntersectionObserver((entries) => {
              if (entries.some((e) => e.isIntersecting)) bEgTl.play();
              else bEgTl.pause();
            });
            if (introBgCanvasRef.current) bIo.observe(introBgCanvasRef.current);
            observers.push(bIo);
          });
        } else {
          bgEgrets.config.x = '38%';
        }
      }

      // Section 2 — Skills / Prologue slat scene
      if (skillsCanvasRef.current) {
        const sEgrets: SlatLayer = {
          type: 'video',
          src: ASSETS.egrets,
          loop: true,
          config: desktop
            ? {
                x: reduced ? '28%' : '-20%',
                y: '39%',
                width: '20%',
                height: '20vw',
                blackPoint: 255,
                whitePoint: 0,
                xSquares: 140,
                ySquares: 140,
                bgOpacity: 0,
              }
            : {
                x: reduced ? '15%' : '-50%',
                y: '40%',
                width: '50%',
                height: '50vw',
                blackPoint: 255,
                whitePoint: 0,
                xSquares: 140,
                ySquares: 140,
                bgOpacity: 0,
              },
        };

        const skillLayers: SlatLayer[] = [
          {
            type: 'video',
            src: ASSETS.grow,
            loop: false,
            config: desktop
              ? {
                  x: '-8%',
                  y: '8%',
                  width: '36%',
                  height: '90%',
                  blackPoint: 200,
                  whitePoint: 25,
                  xSquares: 125,
                  ySquares: 150,
                  bgOpacity: 0,
                }
              : {
                  x: '-22%',
                  y: '52%',
                  width: '70%',
                  height: '48%',
                  blackPoint: 200,
                  whitePoint: 25,
                  xSquares: 125,
                  ySquares: 150,
                  bgOpacity: 0,
                },
          },
          {
            type: 'video',
            src: ASSETS.grow,
            loop: false,
            flipX: true,
            config: desktop
              ? {
                  x: '62%',
                  y: '40%',
                  width: '24%',
                  height: '58%',
                  blackPoint: 200,
                  whitePoint: 25,
                  xSquares: 125,
                  ySquares: 150,
                  bgOpacity: 0,
                }
              : {
                  x: '52%',
                  y: '64%',
                  width: '52%',
                  height: '36%',
                  blackPoint: 200,
                  whitePoint: 25,
                  xSquares: 125,
                  ySquares: 150,
                  bgOpacity: 0,
                },
          },
          {
            type: 'video',
            src: ASSETS.herd,
            loop: true,
            config: desktop
              ? {
                  x: '8%',
                  y: '52%',
                  width: '50%',
                  height: '38%',
                  blackPoint: 200,
                  whitePoint: 25,
                  xSquares: 200,
                  ySquares: 120,
                  bgOpacity: 0,
                }
              : {
                  x: '-4%',
                  y: '72%',
                  width: '92%',
                  height: '26%',
                  blackPoint: 200,
                  whitePoint: 25,
                  xSquares: 200,
                  ySquares: 120,
                  bgOpacity: 0,
                },
          },
          sEgrets,
        ];

        const sCtrl = slatCanvas(skillsCanvasRef.current, skillLayers, {
          bg: '#120c07',
          fill: '#f0e2d4',
          bgTransparent: true,
        });
        slatControllers.push(sCtrl);

        if (!reduced && skillsSectionRef.current) {
          ctx.add(() => {
            const startX = desktop ? -20 : -50;
            const dur = desktop ? 7 : 5;
            const st = { x: startX };
            const flyTl = gsap.timeline({ repeat: -1, repeatDelay: 2, paused: true });
            flyTl.fromTo(
              st,
              { x: startX },
              {
                x: 100,
                duration: dur,
                ease: 'none',
                onUpdate: () => {
                  sEgrets.config.x = `${st.x}%`;
                },
              }
            );
            const fIo = new IntersectionObserver((entries) => {
              if (entries.some((e) => e.isIntersecting)) flyTl.play();
              else flyTl.pause();
            });
            fIo.observe(skillsSectionRef.current!);
            observers.push(fIo);
          });
        }
      }

      // Transition wavy band strip (#120c07 -> #edd9cf)
      if (bandCanvasRef.current) {
        const bandTex = buildBandStripTexture();
        const bCtrl = slatCanvas(
          bandCanvasRef.current,
          [
            {
              type: 'canvas',
              el: bandTex,
              config: {
                x: '0%',
                y: '0%',
                width: '100%',
                height: '100%',
                xSquares: 150,
                ySquares: 40,
                blackPoint: 255,
                whitePoint: 0,
              },
            },
          ],
          { bg: '#120c07', fill: '#edd9cf' }
        );
        slatControllers.push(bCtrl);
      }
    };

    // 4. initWhy (Section 3 — Projects cream stage)
    const initWhy = () => {
      const section = projectsSectionRef.current;
      const canvas = projectsCanvasRef.current;
      if (!section || !canvas) return;

      const getRects = () => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (desktop) {
          return {
            egrets: rectPct(130, 102, 317, 316, vw, vh),
            topTree: rectPct(1110, 35, 300, 452, vw, vh),
            botTree: rectPct(15, 560, 200, 301, vw, vh),
          };
        }
        return {
          egrets: { x: '52%', y: '0%', width: '46%', height: '18%' },
          topTree: { x: '62%', y: '1%', width: '34%', height: '13%' },
          botTree: { x: '2%', y: '86%', width: '30%', height: '12%' },
        };
      };

      const initialRects = getRects();

      const egretsLayer: SlatLayer = {
        type: 'video',
        src: ASSETS.egrets,
        loop: true,
        config: {
          ...initialRects.egrets,
          xSquares: 140,
          ySquares: 140,
          blackPoint: reduced ? 200 : 256,
          whitePoint: reduced ? 55 : 255,
          bgOpacity: 0,
        },
      };

      const topTreeLayer: SlatLayer = {
        type: 'image',
        src: ASSETS.acacia,
        flipX: true,
        config: {
          ...initialRects.topTree,
          gamma: 0.6,
          xSquares: 170,
          ySquares: 150,
          blackPoint: reduced ? 30 : 256,
          whitePoint: reduced ? 235 : 255,
          bgOpacity: 0,
        },
      };

      const botTreeLayer: SlatLayer = {
        type: 'image',
        src: ASSETS.acacia,
        config: {
          ...initialRects.botTree,
          gamma: 0.6,
          xSquares: 170,
          ySquares: 150,
          blackPoint: reduced ? 30 : 256,
          whitePoint: reduced ? 235 : 255,
          bgOpacity: 0,
        },
      };

      const pCtrl = slatCanvas(canvas, [topTreeLayer, botTreeLayer, egretsLayer], {
        bg: '#edd9cf',
        fill: '#29190c',
        bgTransparent: true,
      });
      slatControllers.push(pCtrl);

      let egretCurrentX = reduced ? 10 : -parseFloat(initialRects.egrets.width);

      const onResizeRects = () => {
        const r = getRects();
        egretsLayer.config.y = r.egrets.y;
        egretsLayer.config.width = r.egrets.width;
        egretsLayer.config.height = r.egrets.height;
        if (reduced) {
          egretsLayer.config.x = r.egrets.x;
        }
        Object.assign(topTreeLayer.config, r.topTree);
        Object.assign(botTreeLayer.config, r.botTree);
        pCtrl.render();
      };
      window.addEventListener('resize', onResizeRects);
      cleanups.push(() => window.removeEventListener('resize', onResizeRects));

      if (reduced) return;

      ctx.add(() => {
        // Draw-in levels scrub
        gsap
          .timeline({
            scrollTrigger: {
              trigger: section,
              start: 'top 80%',
              end: 'top -60%',
              scrub: true,
            },
          })
          .to(egretsLayer.config, { blackPoint: 200, whitePoint: 55, ease: 'none' }, 0)
          .to(topTreeLayer.config, { blackPoint: 30, whitePoint: 235, ease: 'none' }, 0)
          .to(botTreeLayer.config, { blackPoint: 30, whitePoint: 235, ease: 'none' }, 0);

        // Egrets fly across full width while visible
        const startX = -parseFloat(initialRects.egrets.width);
        const egState = { x: startX };
        const flyTl = gsap.timeline({ repeat: -1, repeatDelay: 2, paused: true });
        flyTl.fromTo(
          egState,
          { x: startX },
          {
            x: 100,
            duration: 7,
            ease: 'none',
            onUpdate: () => {
              egretCurrentX = egState.x;
              egretsLayer.config.x = `${egretCurrentX}%`;
            },
          }
        );
        const pIo = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) flyTl.play();
          else flyTl.pause();
        });
        pIo.observe(section);
        observers.push(pIo);

        if (desktop) {
          // Title scales 0 -> 1
          if (whyTitleBlockRef.current) {
            gsap.fromTo(
              whyTitleBlockRef.current,
              { scale: 0 },
              {
                scale: 1,
                ease: easeInOut,
                scrollTrigger: {
                  trigger: section,
                  start: 'top 70%',
                  end: 'top -40%',
                  scrub: true,
                },
              }
            );
          }

          // Cards fly in tilted from right edge (seeded seed 3)
          const rand = makeSeededRand(3);
          const cards = cardRefs.current.filter(Boolean) as HTMLButtonElement[];
          const cardTl = gsap.timeline({
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: 'bottom bottom',
              scrub: true,
            },
          });

          cards.forEach((card, i) => {
            const signX = rand() > 0.5 ? 1 : -1;
            const signY = rand() > 0.5 ? 1 : -1;
            const signR = rand() > 0.5 ? 1 : -1;
            const rx = (10 * rand() + 20) * signX;
            const ry = 5 * signY;
            const rot = (5 * rand() + 5) * signR;
            const cardRect = card.getBoundingClientRect();
            const startOffX = window.innerWidth - cardRect.left + 40;
            const yOff = ry + 75 + (i % 2 === 0 ? 15 : -15);

            cardTl.fromTo(
              card,
              {
                x: startOffX,
                xPercent: rx,
                yPercent: yOff,
                rotation: rot,
              },
              {
                x: 0,
                xPercent: 0,
                yPercent: 0,
                rotation: 0,
                ease: easeOut,
                duration: 1,
              },
              i * 0.45
            );
          });
          // Final .35 hold
          cardTl.to({}, { duration: 0.35 });
        } else {
          const cards = cardRefs.current.filter(Boolean) as HTMLButtonElement[];
          cards.forEach((card) => {
            gsap.from(card, {
              scale: 0,
              rotateY: -90,
              rotate: -25,
              duration: DUR_L,
              delay: 0.2,
              ease: easeOut,
              transformPerspective: 1000,
              scrollTrigger: {
                trigger: card,
                start: 'top 90%',
                toggleActions: 'play none none reset',
              },
            });
          });
        }
      });
    };

    // 5. initText (skills quote char highlight + dotted word-pop labels)
    const initText = () => {
      if (reduced) return;

      ctx.add(() => {
        if (skillsQuoteRef.current && skillsSectionRef.current) {
          const splitQ = SplitText.create(skillsQuoteRef.current, { type: 'chars,words' });
          splitInstances.push(splitQ);
          gsap.from(splitQ.chars, {
            opacity: 0.1,
            ease: easeOut,
            stagger: 0.1,
            scrollTrigger: {
              trigger: skillsSectionRef.current,
              start: 'top 75%',
              end: 'bottom 60%',
              scrub: true,
            },
          });
        }

        [skillsLabelRef.current, whyKickerRef.current].forEach((el) => {
          if (!el) return;
          const sp = SplitText.create(el, { type: 'words' });
          splitInstances.push(sp);
          gsap.from(sp.words, {
            scale: 0,
            opacity: 0,
            yPercent: gsap.utils.wrap([-150, 75, -75, 150]),
            duration: DUR_L,
            stagger: { each: 0.04, from: 'random' },
            ease: easeOut,
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              once: true,
            },
          });
        });
      });
    };

    // 6. initMagnetic (MENU, CONTACT, badge on hover devices)
    const initMagnetic = () => {
      if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      const root = rootRef.current;
      if (!root) return;
      const els = root.querySelectorAll<HTMLElement>('.js-magnetic');
      els.forEach((el) => {
        const onMove = (e: MouseEvent) => {
          const r = el.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2);
          const dy = e.clientY - (r.top + r.height / 2);
          gsap.to(el, {
            x: dx * 0.35,
            y: dy * 0.35,
            rotation: (dx / Math.max(1, r.width)) * 4,
            duration: 0.6,
            ease: 'power3.out',
          });
        };
        const onLeave = () => {
          gsap.to(el, {
            x: 0,
            y: 0,
            rotation: 0,
            duration: 1.2,
            ease: 'elastic.out(1, 0.3)',
          });
        };
        el.addEventListener('mousemove', onMove);
        el.addEventListener('mouseleave', onLeave);
        cleanups.push(() => {
          el.removeEventListener('mousemove', onMove);
          el.removeEventListener('mouseleave', onLeave);
        });
      });
    };

    waitFonts().then(() => {
      if (destroyed) return;
      initScrollVideo();
      initHeroMotion();
      initScenes();
      initWhy();
      initText();
      initMagnetic();
      ScrollTrigger.refresh();
    });

    return () => {
      destroyed = true;
      ctx.revert();
      splitInstances.forEach((s) => s.revert());
      slatControllers.forEach((c) => c.destroy());
      observers.forEach((o) => o.disconnect());
      cleanups.forEach((fn) => fn());
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
      if (tickerFn) gsap.ticker.remove(tickerFn);
      if (lenis) lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Lock Lenis scroll while modal/drawer is open
  useEffect(() => {
    const locked = menuOpen || Boolean(selectedProject);
    if (locked) {
      lenisRef.current?.stop();
      document.body.style.overflow = 'hidden';
    } else {
      lenisRef.current?.start();
      document.body.style.overflow = '';
    }
  }, [menuOpen, selectedProject]);

  return (
    <div id="top" ref={rootRef}>
      {/* =====================================================
          SECTION 1 — HERO (Name, Roles, Education, Scroll Dolly)
         ===================================================== */}
      <section ref={heroAreaRef} className="hero-scroll-area" aria-label="Introduction">
        <div ref={heroWrapRef} className="hero-w">
          <canvas ref={heroCanvasRef} className="hero-video" aria-hidden="true" />
          <img
            src={ASSETS.plate1400}
            alt="Atmospheric sunlit landscape backdrop"
            className="hero-plate-mobile"
            referrerPolicy="no-referrer"
          />

          <div ref={heroOverlayRef} className="hero-s">
            <nav ref={navRef} className="hero-nav" aria-label="Primary navigation">
              <div className="nav-left">
                <button
                  type="button"
                  className="nav-menu-btn js-magnetic nav-reveal"
                  onClick={() => {
                    setMenuTab('profile');
                    setMenuOpen(true);
                  }}
                  aria-label="Open menu and full resume"
                >
                  <span className="burger-lines" aria-hidden="true" />
                  <span>MENU</span>
                </button>
                <a
                  href="#skills"
                  className="nav-link nav-hide-mobile nav-reveal"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavigate('#skills');
                  }}
                >
                  SKILLS
                </a>
              </div>

              <a
                href="#top"
                className="nav-logo nav-reveal"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('#top');
                }}
              >
                {RESUME.fullName.toUpperCase()}
              </a>

              <div className="nav-right">
                <a
                  href="#projects"
                  className="nav-link nav-hide-mobile nav-reveal"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavigate('#projects');
                  }}
                >
                  PROJECTS
                </a>
                <button
                  type="button"
                  className="nav-pill js-magnetic nav-reveal"
                  onClick={() => {
                    setMenuTab('contact');
                    setMenuOpen(true);
                  }}
                >
                  CONTACT
                </button>
              </div>
            </nav>

            <div ref={heroLabelRef} className="hero-label">
              {RESUME.heroLabel}
            </div>

            <a
              ref={badgeRef}
              href="#projects"
              className="hero-badge js-magnetic"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('#projects');
              }}
            >
              <span>VIEW</span>
              <span>PROJECTS</span>
            </a>

            <div ref={wordmarkWrapRef} className="wordmark-w" aria-label={RESUME.fullName}>
              <canvas ref={wordmarkCanvasRef} />
            </div>

            <div ref={infoRowRef} className="hero-info-row">
              {RESUME.heroInfo.map((col) => (
                <div key={col.title} className="hero-info-col">
                  <div className="hero-info-title">{col.title}</div>
                  <div className="hero-info-sub">{col.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sand-toned WebGL slat landscape layers */}
        <div className="intro-bg" aria-hidden="true">
          <canvas ref={introBgCanvasRef} />
        </div>
        <div className="intro-over" aria-hidden="true">
          <canvas ref={introOverCanvasRef} />
        </div>
      </section>

      {/* =====================================================
          SECTION 2 — SKILLS (Dark slat stage with growing trees)
         ===================================================== */}
      <section id="skills" ref={skillsSectionRef} className="prologue-section" aria-label="Technical skills">
        <canvas ref={skillsCanvasRef} className="prologue-canvas" aria-hidden="true" />

        <div className="prologue-copy">
          <p ref={skillsQuoteRef} className="prologue-quote">
            {RESUME.skillsQuote}
          </p>
          <p className="prologue-meta">{RESUME.skillsLine}</p>
        </div>

        <div className="prologue-label-wrap">
          <span ref={skillsLabelRef} className="dotted-label">
            SKILLS
          </span>
        </div>
      </section>

      {/* Wavy slat transition strip (#120c07 → #edd9cf) */}
      <div className="band-strip" aria-hidden="true">
        <canvas ref={bandCanvasRef} />
      </div>

      {/* =====================================================
          SECTION 3 — PROJECTS (Cream stage, flying-in cards)
         ===================================================== */}
      <section id="projects" ref={projectsSectionRef} className="why-section" aria-label="Projects">
        <div className="why-sticky">
          <canvas ref={projectsCanvasRef} className="why-canvas" aria-hidden="true" />

          <div className="why-frame">
            <div ref={whyTitleBlockRef} className="why-title-block">
              <span ref={whyKickerRef} className="dotted-label why-kicker">
                SELECTED WORK
              </span>
              <h2 className="why-heading">
                FEATURED
                <span className="indent">PROJECTS</span>
              </h2>
            </div>

            {PROJECTS.map((project, idx) => (
              <button
                key={project.id}
                type="button"
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className={`proj-card ${project.slot}`}
                style={{ backgroundImage: `url("${ASSETS.cards}")` }}
                aria-label={`${project.title} — view project details`}
                onClick={() => setSelectedProject(project)}
              >
                <div className="proj-card-inner">
                  <div className="proj-card-meta">{project.category}</div>
                  <div className="proj-card-title">{project.title}</div>
                  <div className="proj-card-desc">{project.summary}</div>
                </div>
                <span className="proj-card-arrow" aria-hidden="true" />
              </button>
            ))}

            <footer className="why-footer-bar">
              <span>
                {RESUME.fullName.toUpperCase()} · {RESUME.location.toUpperCase()}
              </span>
              <div className="why-footer-links">
                <a href={`mailto:${RESUME.email}`}>EMAIL</a>
                <a href={RESUME.github} target="_blank" rel="noopener noreferrer">
                  GITHUB
                </a>
                <a href={RESUME.linkedin} target="_blank" rel="noopener noreferrer">
                  LINKEDIN
                </a>
                <a href={RESUME.resumePdfUrl} target="_blank" rel="noopener noreferrer">
                  RESUME
                </a>
              </div>
            </footer>
          </div>
        </div>
      </section>

      {/* Fixed equalizer toggle matching original design */}
      <button
        type="button"
        className={`sound-btn ${soundOff ? 'off' : ''} ${onLightSection ? 'on-light' : ''}`}
        aria-label={soundOff ? 'Enable motion indicator' : 'Pause motion indicator'}
        aria-pressed={!soundOff}
        onClick={() => setSoundOff((v) => !v)}
      >
        <span />
        <span />
        <span />
        <span />
        <span />
      </button>

      {/* Full resume drawer (Menu / Contact) */}
      <MenuDrawer
        open={menuOpen}
        initialTab={menuTab}
        onClose={() => setMenuOpen(false)}
        onNavigate={handleNavigate}
      />

      {/* Project detail modal */}
      <ProjectModal project={selectedProject} onClose={() => setSelectedProject(null)} />
    </div>
  );
}

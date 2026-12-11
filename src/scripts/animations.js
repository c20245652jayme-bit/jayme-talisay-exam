import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let motionContext;

function initAnimations() {
  motionContext?.revert();
  motionContext = gsap.matchMedia();

  motionContext.add('(prefers-reduced-motion: no-preference)', () => {
    const isHomePage = Boolean(document.querySelector('.hero'));
    const progressBar = document.querySelector('.scroll-progress');

    if (isHomePage) {
      const introTargets = [
        document.querySelector('.hero-label'),
        document.querySelector('.hero-title'),
        document.querySelector('.hero-description'),
        document.querySelector('.hero .mt-10'),
      ].filter(Boolean);

      if (introTargets.length) {
        gsap.timeline({ defaults: { ease: 'power2.out' } })
          .from(introTargets[0], { autoAlpha: 0, y: 20, duration: 0.6 })
          .from(introTargets[1], { autoAlpha: 0, y: 24, duration: 0.75 }, '-=0.3')
          .from(introTargets.slice(2), {
            autoAlpha: 0,
            y: 18,
            duration: 0.6,
            stagger: 0.12,
          }, '-=0.35');
      }
    } else {
      const headerTargets = gsap.utils.toArray(
        '.page-header .eyebrow, .page-header h1, .page-header .description',
      );
      if (headerTargets.length) {
        gsap.from(headerTargets, {
          autoAlpha: 0,
          y: 22,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power2.out',
        });
      }
    }

    gsap.utils.toArray('.reveal').forEach((element) => {
      gsap.fromTo(
        element,
        { autoAlpha: 0, y: 26 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.65,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: element,
            start: 'top 88%',
            once: true,
          },
        },
      );
    });

    if (progressBar) {
      gsap.fromTo(
        progressBar,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        },
      );
    }

    requestAnimationFrame(() => ScrollTrigger.refresh());
  });
}

document.addEventListener('astro:page-load', initAnimations);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAnimations, { once: true });
} else {
  initAnimations();
}

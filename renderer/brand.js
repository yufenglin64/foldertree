'use strict';

(() => {
  const button = document.getElementById('brandPlay');
  const stage = document.getElementById('brandStage');
  const toolbar = button.closest('.toolbar');
  const curtain = stage.querySelector('.brand-curtain');
  const scene = stage.querySelector('.brand-scene');
  const lockup = stage.querySelector('.brand-lockup');
  const word = stage.querySelector('.brand-word');
  const artwork = stage.querySelector('svg');
  const animations = [];
  let timeout, cover, toolbarFade;

  function stop() {
    clearTimeout(timeout);
    stage.hidden = true;
    document.body.classList.remove('brand-playing');
    for (const animation of animations) animation.cancel();
    animations.length = 0;
    cover = toolbarFade = null;
  }

  function animate(el, frames, delay, duration, easing = 'ease-out') {
    const animation = el.animate(frames, { delay, duration, fill: 'both', easing });
    animations.push(animation);
    return animation;
  }

  function play(startup = false) {
    const replay = !stage.hidden;
    const opacity = replay ? Number(getComputedStyle(curtain).opacity) : Number(startup);
    const reduced = reducedMotion.matches;
    const duration = reduced ? 700 : 2860;
    // Let the sprig settle as the fade starts. Hold the fully restored workspace
    // for two frames before removing the input shield and compositing layers.
    const exit = [
      { opacity: 1, offset: reduced ? .76 : 2420 / duration, easing: 'cubic-bezier(.32,0,.58,1)' },
      { opacity: 0, offset: .988 }, { opacity: 0 }
    ];
    const frames = [{ opacity }, { opacity: 1, offset: .045 }, ...exit];
    const toolbarFrames = frames.map(f => ({ ...f, opacity: 1 - f.opacity }));
    clearTimeout(timeout);
    timeout = setTimeout(stop, duration + 100);
    if (replay) {
      // Rewind in place. Even during the exit, start at the current opacity
      // without exposing the controls or rebuilding the SVG animations.
      cover.effect.setKeyframes(frames);
      toolbarFade.effect.setKeyframes(toolbarFrames);
      for (const animation of animations) {
        animation.currentTime = 0;
        animation.play();
      }
      return;
    }

    ControlHints.hide();
    hideTooltip();
    stage.hidden = false;
    document.body.classList.add('brand-playing');
    cover = animate(curtain, frames, 0, duration, 'linear');
    animate(scene, [{ opacity: 0 }, { opacity: 1, offset: .08 }, ...exit], 0, duration, 'linear');
    toolbarFade = animate(toolbar, toolbarFrames, 0, duration, 'linear');
    cover.onfinish = event => {
      if (event.target === cover && cover.playState === 'finished') stop();
    };
    if (reduced) return;

    const pop = 'cubic-bezier(.2,.85,.34,1.18)';
    const glide = 'cubic-bezier(.28,.78,.21,1)';
    const grow = { opacity: [0, 1], transform: ['scale(.05)', 'scale(1)'] };
    animate(artwork.querySelector('.brand-ground'), { transform: ['scaleX(0)', 'scaleX(1)'] }, 70, 305);
    animate(artwork.querySelector('.brand-folder'), grow, 40, 345, pop);
    artwork.querySelectorAll('.brand-root, .brand-stem').forEach((stem, i) => {
      animate(stem, { strokeDashoffset: [1, 0] }, [155, 320, 335, 480, 600][i], 425, 'ease-in-out');
    });
    artwork.querySelectorAll('.brand-joint').forEach((joint, i) => {
      animate(joint, grow, 650 + i * 66, 245, pop);
    });
    artwork.querySelectorAll('.brand-foliage use').forEach((leaf, i) => {
      const sway = i % 2 ? -16 : 16;
      animate(leaf, [
        { transform: 'rotate(' + sway + 'deg) scale(.03)', opacity: 0 },
        { opacity: 1, offset: .35 },
        { transform: 'rotate(0deg) scale(1)', opacity: 1 }
      ], 715 + i * 50, 340, pop);
    });

    // The clipping window travels with the tree so the lettering emerges at its right edge.
    const slideEnd = 1890;
    animate(lockup, { transform: ['translateX(calc(var(--word-size) / 2))', 'translateX(0)'] }, 1280, slideEnd - 1280, glide);
    animate(word, { transform: ['translateX(-100%)', 'translateX(0)'] }, 1320, slideEnd - 1320, glide);
    // Grow from the top of the T only once the lettering has landed.
    animate(word.querySelector('.brand-sprig'), [
      { transform: 'rotate(22deg) scale(0)', easing: 'cubic-bezier(.22,.65,.34,1)' },
      { transform: 'rotate(-18deg) scale(1.13)', offset: .43, easing: 'ease-in-out' },
      { transform: 'rotate(10deg) scale(1)', offset: .72, easing: 'ease-in-out' },
      { transform: 'rotate(0deg) scale(1)' }
    ], slideEnd, 560, 'linear');
  }

  // Keep the caret and selection in the search box when the logo is clicked.
  button.addEventListener('pointerdown', e => e.stopPropagation());
  button.addEventListener('mousedown', e => e.preventDefault());
  button.addEventListener('click', e => { e.stopPropagation(); play(); });
  for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'wheel', 'dragenter', 'dragover', 'drop']) {
    stage.addEventListener(type, e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  }
  document.addEventListener('keydown', e => {
    if (stage.hidden) return;
    // Native modal dialogs would sit above the cover. Keep only skip and replay.
    e.stopPropagation();
    e.preventDefault();
    if (e.key === 'Escape') stop();
    else if (!e.isComposing && !e.repeat && Preferences.isLogoShortcut(e)) button.click();
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && !stage.hidden) stop(); });

  // This script runs after preferences and the theme are ready. Opening folders,
  // restoring a window or reloading the renderer must not start another intro.
  if (performance.getEntriesByType('navigation')[0]?.type === 'navigate') play(true);
})();

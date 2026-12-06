const visor = document.querySelector('.diario-visor');

if (visor && typeof visor.showModal === 'function') {
  const scrollArea = visor.querySelector('.diario-visor-scroll');
  const photo = scrollArea.querySelector('img');
  let zoom = 1;
  let fittedWidth = 0;
  let maxZoom = 4;
  let gesture;
  let openingFrom;
  let openingAnimation;
  let irisAnimation;
  let thumbnail;
  let closing = false;
  const travelDuration = 380;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function animateViewer(from, reverse = false, currentAperture) {
    const frame = visor.getBoundingClientRect();
    const target = photo.getBoundingClientRect();
    if (!target.width || !from.width) return;

    // Scale uniformly, then reveal the full frame around the original crop.
    const scale = Math.max(from.width / target.width, from.height / target.height);
    const x = from.left + from.width / 2 - frame.left -
      (target.left - frame.left + target.width / 2) * scale;
    const y = from.top + from.height / 2 - frame.top -
      (target.top - frame.top + target.height / 2) * scale;
    const left = (from.left - frame.left - x) / scale;
    const top = (from.top - frame.top - y) / scale;
    const right = frame.width - left - from.width / scale;
    const bottom = frame.height - top - from.height / scale;

    const duration = reverse ? travelDuration : 600;
    const timing = {
      duration,
      direction: reverse ? 'reverse' : 'normal',
      fill: reverse ? 'forwards' : 'none'
    };
    openingAnimation = visor.animate([
      { transform: `translate(${x}px, ${y}px) scale(${scale})`,
        clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px)`,
        easing: 'cubic-bezier(.22, 1, .36, 1)' },
      ...(!reverse ? [{ transform: 'none', clipPath: 'inset(0px)', offset: travelDuration / duration }] : []),
      { transform: 'none', clipPath: 'inset(0px)' }
    ], timing);

    // A rotating eight-sided aperture opens around the centre of the photo.
    const photoCenterY = (target.top - frame.top + target.height / 2) / frame.height * 100;
    const aperture = (radius, turn, centerY = photoCenterY) => {
      const points = Array.from({ length: 8 }, (_, i) => {
        const angle = i * Math.PI / 4 + turn;
        return `${50 + radius * Math.cos(angle)}% ${centerY + radius * Math.sin(angle)}%`;
      });
      return `polygon(${points.join(', ')})`;
    };
    const irisFrames = currentAperture ? [
      { clipPath: aperture(9, -0.55), easing: 'ease-out' },
      { clipPath: currentAperture }
    ] : [
      { clipPath: aperture(9, -0.55), easing: 'ease-out' },
      { clipPath: aperture(36, -0.22, (photoCenterY + 50) / 2), offset: 0.55, easing: 'ease-in-out' },
      { clipPath: aperture(78, 0, 50) }
    ];
    irisAnimation = scrollArea.animate(irisFrames, timing);
  }

  function closeViewer() {
    if (closing) return;
    if (reducedMotion.matches || !fittedWidth || !thumbnail?.isConnected) {
      visor.close();
      return;
    }
    closing = true;
    gesture = undefined;
    visor.classList.add('is-closing');
    const isOpening = openingAnimation?.playState === 'running';
    if (isOpening && openingAnimation.currentTime < travelDuration) {
      openingAnimation.reverse();
      irisAnimation?.reverse();
    } else {
      const currentAperture = isOpening ? getComputedStyle(scrollArea).clipPath : undefined;
      openingAnimation?.cancel();
      irisAnimation?.cancel();
      const before = photo.getBoundingClientRect();
      applyZoom(1);
      const after = photo.getBoundingClientRect();
      animateViewer(thumbnail.getBoundingClientRect(), true, currentAperture);
      if (before.width !== after.width && after.width) {
        photo.animate([
          { transformOrigin: 'top left', transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width})` },
          { transformOrigin: 'top left', transform: 'none' }
        ], { duration: travelDuration, easing: 'ease-out' });
      }
    }
    openingAnimation.onfinish = () => visor.close();
  }

  function applyZoom(value, point) {
    if (!fittedWidth) return;

    const viewport = scrollArea.getBoundingClientRect();
    const previous = photo.getBoundingClientRect();
    const x = point?.clientX ?? viewport.left + scrollArea.clientWidth / 2;
    const y = point?.clientY ?? viewport.top + scrollArea.clientHeight / 2;
    const clampFraction = (fraction) => Math.min(1, Math.max(0, fraction));
    const fractionX = previous.width ? clampFraction((x - previous.left) / previous.width) : 0.5;
    const fractionY = previous.height ? clampFraction((y - previous.top) / previous.height) : 0.5;

    zoom = Math.min(maxZoom, Math.max(1, value));
    photo.style.width = `${Math.floor(fittedWidth * zoom)}px`;
    const next = photo.getBoundingClientRect();
    scrollArea.scrollLeft += next.left + fractionX * next.width - x;
    scrollArea.scrollTop += next.top + fractionY * next.height - y;
    scrollArea.classList.toggle('is-zoomed', zoom > 1);
  }

  function fitPhoto() {
    if (!visor.open || closing || !photo.naturalWidth) return;

    fittedWidth = Math.min(
      photo.naturalWidth,
      scrollArea.clientWidth,
      scrollArea.clientHeight * photo.naturalWidth / photo.naturalHeight
    );
    maxZoom = Math.max(4, photo.naturalWidth / fittedWidth);
    applyZoom(zoom);
    if (openingFrom) {
      animateViewer(openingFrom);
      openingFrom = undefined;
      visor.style.opacity = '';
    }
  }

  document.querySelectorAll('.diario-entry-body a[data-visor]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      fittedWidth = 0;
      zoom = 1;
      scrollArea.classList.remove('is-zoomed', 'is-dragging');
      photo.style.width = '0px';
      thumbnail = link.querySelector('img');
      photo.alt = thumbnail.alt;
      openingAnimation?.cancel();
      openingFrom = thumbnail.naturalWidth && !reducedMotion.matches
        ? thumbnail.getBoundingClientRect() : undefined;
      visor.style.opacity = openingFrom ? '0' : '';
      visor.showModal();
      photo.src = link.href;
      if (photo.complete) fitPhoto();
    });
  });

  photo.addEventListener('load', fitPhoto);
  photo.addEventListener('error', () => {
    visor.style.opacity = '';
    openingFrom = undefined;
  });
  visor.addEventListener('close', () => {
    if (visor.open) return;
    openingAnimation?.cancel();
    irisAnimation?.cancel();
    closing = false;
    visor.classList.remove('is-closing');
    openingFrom = undefined;
    visor.style.opacity = '';
  });
  window.addEventListener('resize', fitPhoto);
  scrollArea.addEventListener('wheel', (event) => {
    if (closing || !event.deltaY) return;
    event.preventDefault();
    openingAnimation?.cancel();
    irisAnimation?.cancel();
    applyZoom(zoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2), event);
  }, { passive: false });

  photo.addEventListener('pointerdown', (event) => {
    if (closing || event.button !== 0 || !event.isPrimary) return;
    openingAnimation?.cancel();
    irisAnimation?.cancel();
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: scrollArea.scrollLeft,
      top: scrollArea.scrollTop,
      moved: false
    };
    photo.setPointerCapture(event.pointerId);
  });

  photo.addEventListener('pointermove', (event) => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.hypot(dx, dy) > 5) gesture.moved = true;
    if (!gesture.moved || zoom <= 1) return;

    scrollArea.classList.add('is-dragging');
    scrollArea.scrollLeft = gesture.left - dx;
    scrollArea.scrollTop = gesture.top - dy;
  });

  photo.addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.moved) applyZoom(zoom > 1 ? 1 : Math.max(2, photo.naturalWidth / fittedWidth), event);
    gesture = undefined;
    scrollArea.classList.remove('is-dragging');
  });

  photo.addEventListener('lostpointercapture', () => {
    gesture = undefined;
    scrollArea.classList.remove('is-dragging');
  });

  visor.addEventListener('keydown', (event) => {
    if (closing || !['+', '=', '-', '0'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === '0') applyZoom(1);
    else applyZoom(zoom * (event.key === '-' ? 1 / 1.2 : 1.2));
  });

  visor.addEventListener('click', (event) => {
    if (event.target === visor || event.target === scrollArea) closeViewer();
  });
  visor.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeViewer();
  });
}

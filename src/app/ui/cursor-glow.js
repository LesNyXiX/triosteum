  /* ---------- свечение вокруг курсора ---------- */
  (function cursorGlow(){
    var g = $('glow'); if(!g || !window.matchMedia || !matchMedia('(pointer:fine)').matches) return;
    document.addEventListener('pointermove', function(e){
      if(e.pointerType !== 'mouse') return;
      g.style.translate = e.clientX + 'px ' + e.clientY + 'px';
      g.classList.add('on');
    }, { passive:true });
    document.addEventListener('pointerdown', function(e){ if(e.pointerType === 'mouse') g.classList.add('press'); }, { passive:true });
    function release(){ g.classList.remove('press'); }
    document.addEventListener('pointerup', release, { passive:true });
    document.addEventListener('pointercancel', release, { passive:true });
    document.documentElement.addEventListener('mouseleave', function(){ g.classList.remove('on'); });
    window.addEventListener('blur', function(){ release(); g.classList.remove('on'); });
  })();
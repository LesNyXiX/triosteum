  /* Быстрый переход к вводу партии или очереди своей смены. */
  function qualityShortcut(p){
    var entries=SERVER && window.TRIOSTEUM_BOOT.quality_entries;
    var view=entries && p.env === 'mes' && (SERVER.role === 'owner' ? 'shift' : entries[p.id]);
    var button=$('qualityQuick');
    if(view !== 'shift' && view !== 'form'){ if(button) button.hidden=true; return; }
    var name=view === 'form' ? 'Проверить партию в ОТК' : 'Рабочее место ОТК';
    if(!button){
      button=h('button',{id:'qualityQuick',type:'button','class':'btn sm'});
      $('topRun').before(button);
    }
    button.hidden=false;
    button.textContent='ОТК';
    button.setAttribute('aria-label',name);
    button.title=name;
    button.onclick=function(){
      var id=p.id;
      button.disabled=true;
      flushSave();
      SERVER.settleSpace(id).then(function(){
        if(curId() !== id) return;
        flushSave();
        if(SERVER.spaceHasPending(id)){
          toast('Правки не сохранились. Повторите переход в ОТК.');
          return;
        }
        location.href='/quality/'+encodeURIComponent(id)+'?view='+view;
      }).finally(function(){ button.disabled=false; });
    };
  }

  var showProjectBeforeQuality = showProjName;
  showProjName = function(){
    showProjectBeforeQuality();
    qualityShortcut(curProj());
  };

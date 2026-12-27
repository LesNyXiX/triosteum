  /* ---------- экран экосистемы ---------- */
  function envProjects(id){ return PROJ.list.filter(function(p){ return (p.env || 'code') === id; }).sort(function(a, b){ return b.t - a.t; }); }
  function envNewName(k){ return k === 'docs' ? 'Документооборот' : (ENVS[k] && ENVS[k].newName) || 'Новое пространство'; }
  function goEnv(id, demo){
    closeEco();
    if(!ENVS[id]){ toast('Этой среды больше нет — её удалили'); if(typeof envDockRender === 'function') envDockRender(); return; }
    if(demo && id === 'docs'){ makeDocsDemo(); return; }
    if(demo && ENVS[id] && ENVS[id].seed){ ENVS[id].seed(); return; }
    if(demo && ENVS[id] && ENVS[id].demo){ makeEnvDemo(id, typeof demo === 'number' ? demo - 1 : 0); return; }
    var list = envProjects(id);
    if(list.length){ if(list[0].id !== PROJ.cur) switchProj(list[0].id); else toast('Вы уже в среде «' + ENVS[id].name + '»'); }
    else { newProj(envNewName(id), envStarter(id), id); toast('Создано пространство в среде «' + ENVS[id].name + '»' + (ENVS[id].tpl ? ' — по шаблону' : '')); }
  }
  // Контуры SVG из утверждённого Triosteum.html.
  var TS_ICON_PATHS = {
  "side": "M3 4H21V20H3ZM9 4V20",
  "clock": "M4 5V10H9M4 10A9 9 0 1 1 5 17M12 7V12L16 14",
  "play": "M6 4L20 12 6 20Z",
  "plus": "M4 12H20M12 4V20",
  "minus": "M4 12H20",
  "fit": "M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15",
  "pointer": "M5 3L20 13 13 14 10 21Z",
  "hand": "M7 12V6a1.5 1.5 0 013 0v5-8a1.5 1.5 0 013 0v8-6a1.5 1.5 0 013 0v7-4a1.5 1.5 0 013 0v7a7 7 0 01-13 3L2 12Q3 9 7 13Z",
  "note": "M4 4H20V15L15 20H4ZM15 20V15H20M8 9H16M8 13H12",
  "flow": "M3 3H10V10H3ZM14 14H21V21H14ZM6 10V17H14M14 6H21M17 3V9",
  "table": "M3 4H21V20H3ZM3 10H21M3 15H21M10 10V20",
  "calc": "M5 5H19M5 12H19M5 19H19M9 2L5 5 9 8M15 16L19 19 15 22",
  "branch": "M3 12L12 3 21 12 12 21Z",
  "person": "M8 7A4 4 0 1 0 16 7A4 4 0 1 0 8 7M4 21Q4 14 12 14T20 21",
  "check": "M20 10A9 9 0 1 1 14 3M8 11L12 15 21 5",
  "close": "M5 5L19 19M5 19L19 5",
  "layers": "M2 8L12 3 22 8 12 13ZM3 13L12 18 21 13M3 17L12 22 21 17",
  "path": "M4 6H20M4 12H15M4 18H11",
  "home": "M3 10L12 3 21 10V21H14V14H10V21H3Z",
  "folder": "M2 5H10L12 8H22V20H2Z",
  "search": "M16 16L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10",
  "ai": "M10 3Q10 12 1 12Q10 12 10 21Q10 12 19 12Q10 12 10 3M19 2V8M16 5H22",
  "code": "M7 6L1 12 7 18M17 6L23 12 17 18M14 3L10 21",
  "img": "M3 4H21V20H3ZM3 17L9 11 14 16 17 13 21 17M15 8h1v1h-1z",
  "vector": "M3 3L19 8 21 16 16 21 8 19ZM3 3L12 12M15 12A2 2 0 1 0 11 12A2 2 0 1 0 15 12",
  "slides": "M2 4H22V17H2ZM12 17V22M7 22H17M6 13L10 9 14 12 18 7",
  "settings": "M3 7H8M12 7H21M3 17H13M17 17H21M12 7A2 2 0 1 0 8 7A2 2 0 1 0 12 7M17 17A2 2 0 1 0 13 17A2 2 0 1 0 17 17",
  "more": "M5 12h1m5 0h1m5 0h1",
  "split": "M2 4H22V20H2ZM12 4V20",
  "chart": "M4 20V12M11 20V4M18 20V8",
  "box": "M2 8L12 3 22 8V17L12 22 2 17ZM2 8L12 13 22 8M12 13V22",
  "inbox": "M2 14L6 5H18L22 14V20H2ZM2 14H8L10 17H14L16 14H22"
};
  function tsIcon(name){
    return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + TS_ICON_PATHS[name] + '"/></svg>';
  }
  var ecoTrigger = null;
  // Одна карта команд для плиток каталога и навигации.
  var tsRooms = [
    ['Разработка','IDE и отладка','code'],
    ['Графика','Векторный холст','vector'],
    ['Инженерия','Эскиз детали с размерами','cad'],
    ['Офис','Документ и таблица','docs'],
    ['Студия ИИ','Схема по описанию','ai'],
    ['Автоматизация','Маршруты документов','flow']
  ];
  function tsRoomButtons(box, descriptions){
    box.replaceChildren();
    tsRooms.forEach(function(room){
      var b = h('button', { type:'button', 'class':'ts-nav-link', text:room[0] });
      if(descriptions) b.appendChild(h('small', { text:room[1] }));
      b.prepend(h('span', { 'class':'ts-room-icon', 'aria-hidden':'true', html:tsIcon(({code:'code',vector:'vector',cad:'box',docs:'note',ai:'ai',flow:'flow'})[room[2]]) }));
      b.addEventListener('click', function(){
        closeEco(); tsCloseNav();
        if(room[2] === 'ai') openArc();
        else if(room[2] === 'flow'){ if(ENV.id !== 'docs') goEnv('docs'); ofSetTab('auto'); }
        else goEnv(room[2]);
      });
      box.appendChild(b);
    });
  }
  function tsCloseNav(){
    document.body.classList.remove('ts-nav-open');
    $('tsNavToggle').setAttribute('aria-expanded','false');
  }
  $('tsNavToggle').addEventListener('click', function(){
    this.setAttribute('aria-expanded', String(document.body.classList.toggle('ts-nav-open')));
    if(document.body.classList.contains('ts-nav-open')) $('tsSidebar').querySelector('button').focus();
  });
  function tsOpenBlockLibrary(){
    closeEco();
    if(officeOn()) ofSetTab('auto');
    $('bLib').click();
  }
  $('tsSidebar').addEventListener('click', function(e){
    var b = e.target.closest('[data-action]');
    if(!b) return;
    tsCloseNav();
    if(b.dataset.action === 'bLib') tsOpenBlockLibrary();
    else $(b.dataset.action).click();
  });
  function tsNavigateOffice(tab){
    goEnv('docs'); ofSetTab(tab);
  }
  function tsNavAction(parent, title, icon, action){
    $(parent).appendChild(h('button', { type:'button', 'class':'ts-nav-link',
      html:tsIcon(icon) + title, on:{ click:function(){ closeEco(); tsCloseNav(); action(); } } }));
  }
  tsNavAction('tsMainLinks','Рабочее пространство','home',function(){ if(officeOn()) ofSetTab('desk'); else backToCanvas(); });
  tsNavAction('tsMainLinks','Файлы','folder',function(){ tsNavigateOffice('desk'); });
  tsNavAction('tsOfficeLinks','ИИ-архитектор','ai',openArc);
  tsNavAction('tsOfficeLinks','Шаблоны','layers',function(){ goEnv('docs'); openTpl(); });
  tsNavAction('tsOfficeLinks','Команда','person',function(){ if(SERVER) openTeam(); else toast('Команда доступна в облаке'); });
  $('tsMore').addEventListener('click', function(){
    var r = this.getBoundingClientRect();
    openMenuAt([
      { label:'Поделиться пространством', icon:'file', sub:shareItems() },
      { label:'Подключения ИИ', icon:'plug', act:clOpenPanel },
      { label:CL.on ? 'Выключить подключение ИИ' : 'Включить подключение ИИ', icon:'plug', act:function(){ $('claudeBtn').click(); } },
      SERVER && SERVER.admin ? { label:'Администрирование', icon:'pers', act:function(){ $('admBtn').click(); } } : null,
      { label:'Инструменты доски', icon:'lib', sub:[
        { label:ENV.word.lib, icon:'lib', act:tsOpenBlockLibrary },
        { label:ENV.word.scheme, icon:'file', act:function(){ $('bScheme').click(); } },
        { label:ENV.word.create, icon:'plus', act:openCreate },
        { label:'Конструктор схемы', icon:'layout', act:function(){ $('bBuild').click(); } },
        { label:'Размер текста', icon:'text', act:function(){ openTextMenu($('tsMore')); } },
        { label:'Горячие клавиши', icon:'keys', act:function(){ showTip($('bKeys'), 5000, $('tsMore')); } }
      ] },
      { label:'Настройки', icon:'pers', act:openPers }
    ], r.right - 230, r.bottom + 5, this);
  });
  $('tsRunHistory').addEventListener('click', function(){ cmpOpen(); cmpTabs('hist'); });
  $('tsCreate').addEventListener('click', function(e){
    if(!$('eco').hidden){ closeEco(); $('projBtn').click(); return; }
    if(officeOn()) openMenuAt(newItems(), this.getBoundingClientRect().right - 190, this.getBoundingClientRect().bottom + 5, this);
    else {
      e.stopPropagation();
      if(addMenu.hidden || addMenu._anchor !== this){
        closeAddMenu(); closeCtx(); openAddMenu(this);
      } else closeAddMenu();
    }
  });
  function openEco(){
    ecoTrigger = document.activeElement;
    closeCtx(); hidePop(); renderEco(); $('eco').hidden = false; renderTsProjects();
    // свои среды компании могли появиться у коллег — подтягиваем и перерисовываем
    if(SERVER) cenvRefresh().then(function(){ if(!$('eco').hidden) renderEco(); });
    var f = $('eco').querySelector('.eco-card.go .eco-open'); if(f) f.focus();
  }
  function closeEco(){
    var eco = $('eco');
    if(eco.hidden) return;
    var restoreFocus = eco.contains(document.activeElement);
    eco.hidden = true;
    $('tsCatalog').removeAttribute('aria-current');
    document.body.classList.remove('ts-catalog-open'); renderTsProjects();
    if(restoreFocus && ecoTrigger && ecoTrigger.isConnected) ecoTrigger.focus();
    ecoTrigger = null;
  }
  function renderEco(){
    $('tsCatalog').setAttribute('aria-current','page');
    document.body.classList.add('ts-catalog-open');
    tsRoomButtons($('tsHub'), true);
    var g = $('ecoGrid'); g.innerHTML = '';
    var groups = {};
    ['Процессы','Офис и графика','Предприятие','Пространство'].forEach(function(label){
      groups[label] = h('div', { 'class':'ts-catalog-group' }, [h('h3', { text:label })]);
      g.appendChild(groups[label]);
    });
    Object.keys(ENVS).forEach(function(k){
      var e = ENVS[k], n = envProjects(k).length, here = ENV.id === k;
      var ii = ({code:'code',docs:'note',photo:'img',vector:'vector',cad:'box',mes:'flow',fin:'chart',hr:'person',crm:'inbox',analytics:'chart'})[k] || 'box';
      var card = h('article', { 'class':'eco-card go' + (here ? ' here' : ''), style:'--ec:' + e.color }, [
        h('div', { 'class':'eco-top' }, [ h('span', { 'class':'eco-ic ts-line-icon', html:tsIcon(ii) }),
          here ? h('span', { 'class':'eco-tag', text:'вы здесь' }) : e.custom ? h('span', { 'class':'eco-tag org', text:'компании', title:'Своя среда вашей организации' + (e.byName ? ' · создал ' + e.byName : '') }) : null ].filter(Boolean)),
        h('h3', null, [ h('button', { type:'button', 'class':'eco-open', text:e.name, title:'Открыть среду «' + e.name + '»' }) ]), h('p', { text:e.desc }),
        h('div', { 'class':'eco-meta', text:'Пространств: ' + n + ' · типов блоков: ' + e.langs.length + ' · в библиотеке: ' + e.plugins.length }),
        h('div', { 'class':'eco-acts' }, [
          h('button', { type:'button', 'class':'btn', text:'Новое пространство', on:{ click:function(ev){ ev.stopPropagation(); closeEco(); newProj(envNewName(k), envStarter(k), k); if(ENVS[k] && ENVS[k].tpl) toast('Пространство создано по шаблону среды «' + ENVS[k].name + '»'); } } }),
          k === 'docs' || e.demo || e.seed ? h('button', { type:'button', 'class':'btn', text:k === 'docs' ? 'Пример офиса' : (e.demos && e.demos.length > 1 ? 'Примеры ▾' : 'Пример'), on:{ click:function(ev){ ev.stopPropagation();
            if(e.demos && e.demos.length > 1){ var r = ev.currentTarget.getBoundingClientRect(); openMenuAt([{ head:'Примеры: ' + e.short.toLowerCase() }].concat(e.demos.map(function(d, i){ return { label:d.menu ? d.menu.charAt(0).toUpperCase() + d.menu.slice(1) : d.name, icon:'layout', act:function(){ goEnv(k, i + 1); } }; })), r.left, r.bottom + 4); return; }
            goEnv(k, true); } } }) : null,
          e.custom && cenvCanEdit(e) ? h('button', { type:'button', 'class':'btn ghost', text:'Настроить', on:{ click:function(ev){ ev.stopPropagation(); openEnvBuilder(e); } } }) : null
        ].filter(Boolean))
      ]);
      card.addEventListener('click', function(){ goEnv(k); });
      var actions = card.querySelector('.eco-acts');
      var more = h('button', { type:'button', 'class':'btn sm ts-env-more', 'aria-label':'Действия среды «' + e.name + '»', 'aria-haspopup':'menu', text:'⋯' });
      more.addEventListener('click', function(ev){
        ev.stopPropagation();
        var r = more.getBoundingClientRect();
        var entries = [];
        Array.prototype.forEach.call(actions.children, function(b){
          if(b.textContent === 'Примеры ▾'){
            e.demos.forEach(function(d,i){ entries.push({ label:d.menu ? d.menu.charAt(0).toUpperCase() + d.menu.slice(1) : d.name, act:function(){ goEnv(k,i+1); } }); });
          } else entries.push({ label:b.textContent, act:function(){ b.click(); } });
        });
        openMenuAt(entries, r.right - 190, r.bottom + 5, more);
      });
      if(e.demo || e.seed) card.appendChild(h('button', { type:'button', 'class':'btn sm ts-env-example', text:'Пример',
        'aria-label':'Пример: ' + e.name, on:{ click:function(ev){ ev.stopPropagation(); goEnv(k, true); } } }));
      card.appendChild(more);
      groups[e.custom ? 'Пространство' : k === 'code' ? 'Процессы' : ['docs','photo','vector','cad'].indexOf(k) >= 0 ? 'Офис и графика' : 'Предприятие'].appendChild(card);
    });
    function link(group, title, icon, action){
      groups[group].appendChild(h('button', { type:'button', 'class':'ts-nav-link', html:tsIcon(({layout:'flow',lib:'box',map:'split',folder:'folder',undo:'clock',group:'person',pers:'settings'})[icon] || 'path') + ' ' + title, on:{ click:function(){ closeEco(); action(); } } }));
    }
    link('Процессы','Доска процессов','layout',function(){ if(isOffice()) ofSetTab('auto'); else backToCanvas(); });
    link('Процессы','История запусков','undo',function(){ cmpOpen(); cmpTabs('hist'); });
    link('Процессы','Библиотека блоков','lib',tsOpenBlockLibrary);
    link('Процессы','Две среды','map',function(){ if($('splitBtn').getClientRects().length) $('splitBtn').click(); else toast('Две среды доступны в широком окне'); });
    link('Офис и графика','Шаблоны файлов','lib',function(){ goEnv('docs'); openTpl(); });
    link('Пространство','Файлы','folder',function(){ goEnv('docs'); ofSetTab('desk'); });
    link('Пространство','История версий','undo',function(){ if(SERVER) verOpen(true); else toast('История версий доступна в облаке'); });
    link('Пространство','Команда','group',function(){ if(SERVER) openTeam(); else toast('Команда доступна в облаке'); });
    link('Пространство','Карта файлов','map',function(){ tsNavigateOffice('map'); });
    link('Пространство','Журнал действий','file',audOpen);
    if(SERVER && SERVER.admin) link('Пространство','Администрирование','pers',openAdmin);
    link('Пространство','Настройки','pers',openPers);
    if(cenvCanEdit(null)){
      var add = h('article', { 'class':'eco-card add' }, [
        h('div', { 'class':'eco-top' }, [ h('span', { 'class':'eco-ic', html:'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' }) ]),
        h('h3', null, [ h('button', { type:'button', 'class':'eco-open', text:'Своя среда' }) ]),
        h('p', { text:'Соберите среду под работу вашей компании из блоков склада, производства, финансов и других сред. Её увидят только сотрудники вашей организации.' }) ]);
      add.addEventListener('click', function(){ openEnvBuilder(null); });
      groups['Пространство'].appendChild(add);
    }
    FUTURE_ENVS.forEach(function(f){
      g.appendChild(h('article', { 'class':'eco-card soon' }, [
        h('div', { 'class':'eco-top' }, [ h('span', { 'class':'eco-ic', html:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + f.ic + '</svg>' }), h('span', { 'class':'eco-tag', text:'скоро' }) ]),
        h('h3', { text:f.name }), h('p', { text:f.desc })
      ]));
    });

  }
  $('ecoBtn').addEventListener('click', openEco);
  $('envChip').addEventListener('click', openEco);
  $('ecoClose').addEventListener('click', closeEco);
  $('eco').addEventListener('keydown', function(e){ if(e.key === 'Escape'){ e.stopPropagation(); closeEco(); } });
  $('eco').addEventListener('pointerdown', function(e){ if(e.target === $('eco')) closeEco(); });

  // демонстрационный маршрут: реестр → договор → условие → согласования → подпись → регистрация → выгрузки
  function makeDocsDemo(){
    newProj('Офис — пример', null, 'docs'); OF.tab = 'desk'; seedOffice(); return;
    newProj('Договоры поставки', null, 'docs');
    var spec = [['sh-contracts'], ['py-words'], ['doc-contract'], ['st-head'], ['cd-big'], ['st-fin'], ['st-sign'], ['st-reg'], ['sn-xlsx'], ['sn-pack']];
    var ids = spec.map(function(s){
      var p = pluginById(s[0]);
      var n = { id:newId('n'), name:p.name, lang:p.lang, x:0, y:0, codes:{}, pluginId:p.id, family:null, desc:p.desc, colors:null };
      G.nodes.push(n); return n;
    });
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [7, 9]].forEach(function(l){ G.edges.push({ id:newId('e'), from:ids[l[0]].id, to:ids[l[1]].id, taps:[] }); });
    var c = viewCenter(); layoutSet(ids, c.x - 900, c.y);
    G.notes.push({ id:newId('t'), text:'Пример маршрута: из реестра формируются договоры, крупные (больше 1 млн) идут на согласование к финансовому директору, затем подпись, регистрация и выгрузка. Нажмите «Запустить».', x:Math.round(c.x - 900), y:Math.round(c.y - 230), fs:14, tint:'blue' });
    saveGraph(); renderGraph(); setTimeout(fitView, 30);
    toast('Открыт пример: маршрут договоров поставки');
  }
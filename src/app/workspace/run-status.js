  // ---------- статусы выполнения на блоках ----------
  var runState = {};
  function applyRun(d, id){
    var old = d.querySelector('.rstat'); if(old) old.remove();
    var st = runState && runState[id], line = d.querySelector('.ts-node-state .ln');
    if(line) d.dataset.runStatus = st ? st.s : '';
    if(line) line.textContent = st ? (st.info || (st.s === 'ok' ? 'Готово' : st.s === 'err' ? 'Ошибка' : 'Пропуск')) : d.dataset.kindLabel;
    if(!st) return;
    if(line) return;
    var s = h('span', { 'class':'rstat ' + st.s, title:st.info, 'aria-label':st.info, text:st.s === 'ok' ? '✓' : (st.s === 'err' ? '!' : '–') });
    d.appendChild(s);
  }
  function setRun(n, s, info){ runState[n.id] = { s:s, info:info }; if(typeof cmpMark === 'function') cmpMark(n, s, info); var d = domOf('node', n.id); if(d) applyRun(d, n.id); }
  function clearRun(){ runState = {}; Array.prototype.forEach.call(el.nodes.querySelectorAll('.rstat'), function(x){ x.remove(); }); Array.prototype.forEach.call(el.nodes.children, function(d){ applyRun(d,d.dataset.id); }); }

  // ---------- подсказка на пустой доске ----------
  var hintP = el.hint.querySelector('p');
  if(hintP && window.matchMedia && matchMedia('(pointer:coarse)').matches) hintP.textContent = 'Удерживайте палец на доске, чтобы добавить элемент, или откройте плагин из библиотеки. Кнопка с лупой вверху — поиск и все команды.';
  else if(hintP) hintP.textContent = 'Нажмите правой кнопкой по доске, чтобы добавить элемент, откройте плагин из библиотеки или нажмите ' + (IS_MAC ? '⌘K' : 'Ctrl+K') + ' — поиск и команды. Файл пространства можно перетащить прямо сюда.';
  window.addEventListener('beforeunload', function(){ try{ stashCur(); }catch(e){} });
  showProjName();

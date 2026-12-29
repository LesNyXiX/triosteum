  /* Быстрый остаток по дням на своей таблице; никаких платежей или записи данных. */
  var CASH_GAP_COLUMNS=['Дата','Тип','Сумма'];
  function cashGapKopecks(value){
    var s=String(value || '').trim();
    if(!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?$/.test(s)) return null;
    var parts=s.replace(/[ \u00a0\u202f]/g,'').split(/[.,]/), whole=Number(parts[0]);
    return whole<=1e9 ? whole*100+Number(((parts[1] || '')+'00').slice(0,2)) : null;
  }
  function cashGapByDay(input, opening){
    var balance=cashGapKopecks(opening);
    if(balance===null) throw new Error('Укажите остаток на начало от 0 до 1 млрд рублей, до двух знаков после запятой.');
    if(input.length>300000) throw new Error('Вставьте до 1000 операций за один расчёт.');
    // Не обрезаем табуляции у последней строки: они обозначают пустые ячейки из Excel.
    var value=input.replace(/^(?:[ \t]*(?:\r\n|\r|\n))+/,'');
    if(!value.trim()) throw new Error('Вставьте таблицу платежей вместе с заголовками.');
    var top=value.split(/\r\n|\r|\n/,1)[0], sep=top.indexOf('\t')>=0 ? '\t' : top.indexOf(';')>=0 ? ';' : ',';
    var rows=parseCsv(value,sep,true), header=rows.shift().map(function(x){return x.trim().toLowerCase();});
    var index=CASH_GAP_COLUMNS.map(function(name){return header.indexOf(name.toLowerCase());});
    if(index.some(function(i){return i<0;})) throw new Error('Нужны столбцы: '+CASH_GAP_COLUMNS.join(' · ')+'.');
    if(index.some(function(i){return header.indexOf(header[i])!==header.lastIndexOf(header[i]);})) throw new Error('Уберите повторяющиеся заголовки.');
    while(rows.length && rows[rows.length-1].length===1 && !rows[rows.length-1][0].trim()) rows.pop();
    if(rows.length>1000) throw new Error('Вставьте до 1000 операций за один расчёт.');
    var days=new Map();
    rows.forEach(function(r,i){
      if(r.length===1 && !r[0].trim()) return;
      var prefix='Строка '+(i+2)+': ';
      if(r.length!==header.length) throw new Error(prefix+'число столбцов не совпадает с заголовком. Если запятая разделяет столбцы CSV, возьмите дробную сумму в кавычки (например, "100,50").');
      if(r.every(function(x){return !x.trim();})) return;
      var when=strictCalendarDay((r[index[0]] || '').trim());
      if(when===null) throw new Error(prefix+'проверьте дату (ДД.ММ.ГГГГ или ГГГГ-ММ-ДД).');
      var type=(r[index[1]] || '').trim().toLowerCase().replace(/ё/g,'е');
      if(type!=='поступление' && type!=='платеж') throw new Error(prefix+'тип должен быть «Поступление» или «Платёж».');
      var amount=cashGapKopecks(r[index[2]]);
      if(amount===null) throw new Error(prefix+'укажите сумму от 0 до 1 млрд рублей, до двух знаков после запятой.');
      var day=days.get(when) || {when:when,incoming:0,outgoing:0};
      if(type==='поступление') day.incoming+=amount; else day.outgoing+=amount;
      days.set(when,day);
    });
    if(!days.size) throw new Error('Добавьте хотя бы одну операцию под заголовками.');
    return [...days.values()].sort(function(a,b){return a.when-b.when;}).map(function(day){
      balance+=day.incoming-day.outgoing; day.balance=balance; return day;
    });
  }
  var cashGapRub=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'});
  var cashGapDate=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});
  function cashGapDialog(){
    if(ENV.id!=='fin' || $('tsCashGapDialog')) return;
    var trigger=document.activeElement, dialog=h('dialog',{id:'tsCashGapDialog','aria-labelledby':'tsCashGapTitle'});
    var form=h('form'), input=h('textarea',{id:'tsCashGapRows','class':'input',rows:5,spellcheck:'false'});
    var opening=h('input',{id:'tsCashOpening','class':'input',inputmode:'decimal',autocomplete:'off'});
    var error=h('p',{role:'alert','class':'ts-cash-error'}), status=h('p',{role:'status'});
    var output=h('div',{'class':'ts-cash-table'});
    function fmt(n){return cashGapRub.format(n/100);}
    function reset(){error.textContent='';status.textContent='';output.replaceChildren();}
    form.append(
      h('h2',{id:'tsCashGapTitle',text:'Кассовый разрыв'}),
      h('p',{text:'Вставьте из Excel или CSV столбцы «Дата», «Тип» и «Сумма». Тип: «Поступление» или «Платёж», суммы без знака минус.'}),
      h('label',{for:'tsCashOpening',text:'Остаток на начало, руб.'}),opening,
      h('label',{for:'tsCashGapRows',text:'Таблица платежей'}),input,
      h('p',{text:'Расчёт показывает остаток на конец каждого дня, но не учитывает порядок платежей внутри дня. Таблица не сохраняется и не отправляется.'}),
      error,h('div',{'class':'ts-cash-actions'},[
        h('button',{type:'submit','class':'btn primary',text:'Рассчитать остаток'}),
        h('button',{type:'button','class':'btn',text:'Закрыть',on:{click:function(){dialog.close();}}})
      ]),status,output);
    dialog.append(form);
    form.addEventListener('input',reset);
    form.addEventListener('submit',function(e){
      e.preventDefault();reset();
      try{
        var days=cashGapByDay(input.value,opening.value), first=days.find(function(d){return d.balance<0;});
        status.textContent=first
          ? 'Первый разрыв: '+cashGapDate.format(first.when)+' · не хватает '+fmt(-first.balance)+'.'
          : 'Кассовых разрывов нет на указанных датах.';
        output.append(h('table',{'aria-label':'Остатки по дням'},[
          h('thead',null,[h('tr',null,['Дата','Поступило','Ушло','Остаток'].map(function(c){return h('th',{scope:'col',text:c});}))]),
          h('tbody',null,days.map(function(d){
            return h('tr',null,[cashGapDate.format(d.when),fmt(d.incoming),fmt(d.outgoing),fmt(d.balance)].map(function(text,j){
              return h('td',{'class':j===3 && d.balance<0 ? 'ts-cash-negative' : '',text:text});
            }));
          }))
        ]));
      }catch(e){error.textContent=e.message;}
    });
    dialog.addEventListener('keydown',function(e){e.stopPropagation();});
    dialog.addEventListener('close',function(){dialog.remove();if(trigger && trigger.isConnected) trigger.focus();});
    document.body.append(dialog);dialog.showModal();opening.focus();
  }
  $('topRun').before(h('button',{type:'button','class':'btn sm ts-cash-gap',text:'Кассовый разрыв',on:{click:cashGapDialog}}));

  /* Список контактов для менеджера: расчёт внутри браузера, без записи в CRM. */
  var CRM_FOLLOW_COLUMNS = ['Клиент','Этап','Последний контакт'];
  function crmFollowList(input, limit, now){
    // Конечные табуляции обозначают пустые ячейки при вставке из Excel.
    var value=input.replace(/^\uFEFF/,'').replace(/^(?:[ \t]*(?:\r\n|\r|\n))+/,'');
    if(!value.trim()) throw new Error('Вставьте таблицу сделок вместе с заголовками.');
    if(value.length>300000) throw new Error('Таблица слишком большая. Вставьте до 1000 сделок.');
    var top=value.split(/\r\n|\r|\n/,1)[0], sep=top.indexOf('\t')>=0 ? '\t' : top.indexOf(';')>=0 ? ';' : ',';
    var rows=parseCsv(value,sep,true), header=rows.shift().map(function(x){return x.trim().toLowerCase();});
    var index=CRM_FOLLOW_COLUMNS.map(function(name){ return header.indexOf(name.toLowerCase()); });
    if(index.some(function(i){return i<0;})) throw new Error('Нужны столбцы: '+CRM_FOLLOW_COLUMNS.join(' · ')+'.');
    if(index.some(function(i){return header.indexOf(header[i])!==header.lastIndexOf(header[i]);})) throw new Error('Уберите повторяющиеся заголовки.');
    while(rows.length && rows[rows.length-1].length===1 && !rows[rows.length-1][0].trim()) rows.pop();
    if(rows.length>1000) throw new Error('Вставьте до 1000 сделок за один расчёт.');
    var today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()), todo=[], problems=[], opened=0;
    rows.forEach(function(r,i){
      if(r.length===1 && !r[0].trim()) return;
      if(r.length!==header.length) throw new Error('Строка '+(i+2)+': число столбцов не совпадает с заголовком.');
      if(r.every(function(x){return !x.trim();})) return;
      var client=(r[index[0]] || '').trim(), stage=(r[index[1]] || '').trim(), contact=(r[index[2]] || '').trim();
      if(!client || !stage) throw new Error('Строка '+(i+2)+': укажите клиента и этап сделки.');
      if(['оплата','отказ'].indexOf(stage.toLowerCase())>=0) return;
      opened++;
      if(!contact){ todo.push({client:client, stage:stage, days:null}); return; }
      var day=strictCalendarDay(contact);
      if(day===null || day>today){
        problems.push([client,contact,day===null ? 'Несуществующая дата или неверный формат' : 'Дата в будущем']);
        return;
      }
      var days=(today-day)/864e5;
      if(days>limit) todo.push({client:client, stage:stage, days:days});
    });
    todo.sort(function(a,b){return Number(b.days===null)-Number(a.days===null) || b.days-a.days;});
    return {todo:todo, problems:problems, opened:opened};
  }
  function crmFollowup(){
    if(ENV.id!=='crm' || $('tsCrmFollowDialog')) return;
    var trigger=document.activeElement, dialog=h('dialog',{id:'tsCrmFollowDialog','aria-labelledby':'tsCrmFollowTitle'});
    var form=h('form'), input=h('textarea',{id:'tsCrmFollowRows','class':'input',rows:5,spellcheck:'false'});
    var days=h('input',{id:'tsCrmFollowDays','class':'input',type:'number',min:1,max:3650,step:1,value:14,required:''});
    var error=h('p',{role:'alert','class':'ts-crm-follow-error'}), status=h('p',{role:'status'}), results=h('div');
    function table(title, cols, rows){
      var wrap=h('div',{'class':'ts-crm-follow-table'});
      wrap.append(h('table',{'aria-label':title},[
        h('thead',null,[h('tr',null,cols.map(function(c){return h('th',{scope:'col',text:c});}))]),
        h('tbody',null,rows.map(function(r){return h('tr',null,r.map(function(c){return h('td',{text:c});}));}))
      ]));
      results.append(h('h3',{text:title}),wrap);
    }
    var example=h('button',{type:'button','class':'btn',text:'Попробовать на примере',on:{click:function(){
      if(input.value) return;
      input.value=[
        CRM_FOLLOW_COLUMNS.join(';'),
        'Пример: магазин А;КП;',
        'Пример: магазин Б;Оплата;01.12.2026',
        'Пример: магазин В;КП;30.02.2027'
      ].join('\n');
      example.disabled=true;
      input.focus();
      form.requestSubmit();
    }}});
    function reset(){error.textContent='';status.textContent='';results.replaceChildren();}
    form.append(
      h('h2',{id:'tsCrmFollowTitle',text:'Кому пора написать'}),
      h('p',{text:'Вставьте из Excel или CSV столбцы «Клиент», «Этап» и «Последний контакт». Даты: ДД.ММ.ГГГГ или ГГГГ-ММ-ДД.'}),
      h('label',{for:'tsCrmFollowRows',text:'Таблица сделок'}),input,
      h('label',{for:'tsCrmFollowDays',text:'Дней без контакта'}),days,
      h('p',{text:'В списке будут открытые сделки без даты или без контакта дольше порога. «Оплата» и «Отказ» не учитываются. Сообщения не отправляются.'}),
      error,h('div',{'class':'ts-crm-follow-actions'},[
        h('button',{type:'submit','class':'btn primary',text:'Показать список'}),
        example,
        h('button',{type:'button','class':'btn',text:'Закрыть',on:{click:function(){dialog.close();}}})
      ]),status,results);
    dialog.append(form);
    form.addEventListener('input',function(){example.disabled=input.value!=='';reset();});
    form.addEventListener('submit',function(e){
      e.preventDefault();reset();
      try{
        var list=crmFollowList(input.value,Number(days.value),new Date());
        status.textContent='Кому написать: '+list.todo.length+' из '+list.opened+' открытых сделок. Проверить даты: '+list.problems.length+'.';
        if(list.todo.length) table('Кому написать',['Клиент','Этап','Последний контакт'],list.todo.map(function(x){
          return [x.client,x.stage,x.days===null ? 'Не указан' : x.days+' дн. назад'];
        }));
        if(list.problems.length) table('Проверить даты',['Клиент','Дата из таблицы','Что исправить'],list.problems);
      }catch(e){error.textContent=e.message;input.focus();}
    });
    dialog.addEventListener('keydown',function(e){e.stopPropagation();});
    dialog.addEventListener('close',function(){dialog.remove();if(trigger && trigger.isConnected) trigger.focus();});
    document.body.append(dialog);dialog.showModal();input.focus();
  }
  $('topRun').before(h('button',{type:'button','class':'btn sm ts-crm-follow',text:'Кому пора написать',on:{click:crmFollowup}}));

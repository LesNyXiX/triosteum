  /* Быстрый расчёт закупки из таблицы пользователя, без отдельной доски. */
  var STOCK_COLUMNS = ['Артикул','Остаток','Расход в день','Срок поставки, дн.'];
  function stockNumeric(value){
    var raw=String(value || '').trim().replace(/[\s\u00a0\u202f]+/g,'');
    if(!/^\d+(?:[.,]\d+)?$/.test(raw)) return NaN;
    var n=Number(raw.replace(',','.'));
    return n <= 1e9 ? n : NaN;
  }
  function stockRows(input){
    // Конечные табуляции обозначают пустые ячейки при вставке из Excel.
    var value=String(input || '').replace(/^\uFEFF/,'').replace(/^(?:[ \t]*(?:\r\n|\r|\n))+/,'');
    if(!value.trim()) throw new Error('Вставьте таблицу с остатками, включая строку заголовков.');
    if(value.length>1000000) throw new Error('Таблица слишком большая. Вставьте до 5000 строк.');
    var top=value.split(/\r\n|\r|\n/,1)[0], sep=top.indexOf('\t')>=0 ? '\t' : top.indexOf(';')>=0 ? ';' : ',';
    var rows=parseCsv(value,sep,true), header=rows.shift().map(function(x){return x.trim().toLowerCase();});
    var index=STOCK_COLUMNS.map(function(name){ return header.indexOf(name.toLowerCase()); });
    if(index.some(function(i){return i<0;})) throw new Error('Нужны столбцы: '+STOCK_COLUMNS.join(' · ')+'. Скачайте пустой шаблон.');
    if(index.some(function(i){ return header.indexOf(header[i]) !== header.lastIndexOf(header[i]); })) throw new Error('Уберите повторяющиеся заголовки столбцов.');
    while(rows.length && rows[rows.length-1].length===1 && !rows[rows.length-1][0].trim()) rows.pop();
    if(rows.length>5000) throw new Error('Вставьте до 5000 строк за один расчёт.');
    var data=[], products=new Set();
    rows.forEach(function(r,i){
      if(r.length===1 && !r[0].trim()) return;
      if(r.length!==header.length) throw new Error('Строка '+(i+2)+': число столбцов не совпадает с заголовком. Если запятая разделяет столбцы CSV, возьмите дробные числа в кавычки (например, "2,5").');
      if(r.every(function(x){return !x.trim();})) return;
      var sku=(r[index[0]] || '').trim(), stock=stockNumeric(r[index[1]]), usage=stockNumeric(r[index[2]]), lead=stockNumeric(r[index[3]]);
      if(!sku || sku.length>120 || !Number.isFinite(stock) || !Number.isFinite(usage) || !Number.isInteger(lead) || lead<1 || lead>3650){
        throw new Error('Строка '+(i+2)+': укажите артикул, неотрицательные остаток и расход, а также срок поставки целым числом дней (1–3650).');
      }
      var key=sku.normalize('NFC').toLowerCase();
      if(products.has(key)) throw new Error('Строка '+(i+2)+': артикул «'+sku+'» повторяется. Объедините его остатки перед расчётом.');
      products.add(key);
      data.push({sku:sku,plan:whReorder(stock,usage,lead,3,14)});
    });
    if(!data.length) throw new Error('Под заголовками нужна хотя бы одна строка с остатками.');
    return data;
  }
  function stockIntake(){
    if(ENV.id !== 'wh' || $('tsStockDialog')) return;
    var trigger=document.activeElement, dialog=h('dialog',{id:'tsStockDialog','aria-labelledby':'tsStockTitle'});
    var form=h('form'), input=h('textarea',{id:'tsStockRows','class':'input',rows:5,spellcheck:'false','aria-describedby':'tsStockHint'});
    var instructions='Скопируйте таблицу остатков из Excel или вставьте CSV вместе с заголовками. Ничего не отправляется поставщикам.';
    var hint=h('p',{id:'tsStockHint',text:instructions});
    var error=h('p',{role:'alert','class':'ts-stock-error'}), status=h('p',{role:'status'}), tableWrap=h('div',{'class':'ts-stock-table'});
    var downloadList=h('button',{type:'button','class':'btn',text:'Скачать список CSV',hidden:''});
    var sample=[
      STOCK_COLUMNS.join(';'),
      'ТК-01 (ткань);10;2,5;5',
      'ФР-02 (фурнитура);20;2,5;5',
      'УП-03 (упаковка);60;2,5;5'
    ].join('\n');
    var example=h('button',{type:'button','class':'btn sm',text:'Попробовать на примере',on:{click:function(){
      if(input.readOnly){
        input.readOnly=false;
        if(input.value===sample) input.value='';
        hint.textContent=instructions;
        example.textContent='Попробовать на примере';
        onEdit();
        input.focus();
        return;
      }
      if(input.value!=='') return;
      input.value=sample;
      input.readOnly=true;
      hint.textContent='Пример только для чтения. Чтобы вставить свои данные, нажмите «Убрать пример».';
      example.textContent='Убрать пример';
      form.requestSubmit();
    }}});
    form.append(
      h('h2',{id:'tsStockTitle',text:'Что заказать со склада'}),
      hint,
      h('div',{'class':'ts-stock-actions'},[example,
        h('button',{type:'button','class':'btn sm',text:'Скачать пустой шаблон',on:{click:function(){download('shablon-ostatkov.csv',csvOf([STOCK_COLUMNS]),'text/csv;charset=utf-8');}}})
      ]),
      h('label',{for:'tsStockRows',text:'Таблица остатков'}),input,error,
      h('div',{'class':'ts-stock-actions'},[h('button',{type:'submit','class':'btn primary',text:'Рассчитать закупку'}),
        h('button',{type:'button','class':'btn',text:'Закрыть',on:{click:function(){dialog.close();}}})]),
      h('p',{text:'Порог: расход за срок поставки + 3 дня резерва. При заказе добавляем запас ещё на 14 дней.'}),
      status,tableWrap,downloadList);
    dialog.append(form);
    var exportRows=[];
    function reset(){
      error.textContent='';status.textContent='';tableWrap.replaceChildren();
      exportRows=[];downloadList.hidden=true;
    }
    function onEdit(){
      if(input.readOnly) return;
      example.disabled=input.value!=='';
      reset();
    }
    input.addEventListener('input',onEdit);
    form.addEventListener('submit',function(e){
      e.preventDefault();reset();
      try{
        var all=stockRows(input.value), need=all.filter(function(x){return x.plan.qty>0;}).sort(function(a,b){
          return Number(b.plan.status==='Срочно')-Number(a.plan.status==='Срочно');
        });
        var demo=input.readOnly;
        status.textContent=(demo?'Вымышленные данные · ':'')+'К заказу: '+need.length+' из '+all.length+(need.length>100?' · Показаны первые 100, полный список в CSV':'');
        if(!need.length) return;
        var fields=['Артикул','Статус','К заказу'];
        tableWrap.append(h('table',{'aria-label':'Список закупки'},[
          h('thead',null,[h('tr',null,fields.map(function(name){return h('th',{scope:'col',text:name});}))]),
          h('tbody',null,need.slice(0,100).map(function(x){return h('tr',null,[x.sku,x.plan.status,x.plan.qty].map(function(v){return h('td',{text:String(v)});}));}))
        ]));
        if(demo) return;
        exportRows=[fields].concat(need.map(function(x){
          var sku=/^[=+\-@]/.test(x.sku) ? "'"+x.sku : x.sku;
          return [sku,x.plan.status,x.plan.qty];
        }));
        downloadList.hidden=false;
      }catch(e){error.textContent=e.message;input.focus();}
    });
    downloadList.addEventListener('click',function(){
      if(exportRows.length) download('spisok-zakupki.csv',csvOf(exportRows),'text/csv;charset=utf-8');
    });
    dialog.addEventListener('keydown',function(e){e.stopPropagation();});
    dialog.addEventListener('close',function(){dialog.remove();if(trigger && trigger.isConnected) trigger.focus();});
    document.body.append(dialog);dialog.showModal();input.focus();
  }
  $('topRun').before(h('button',{type:'button','class':'btn sm ts-stock-intake',text:'Что заказать',on:{click:stockIntake}}));

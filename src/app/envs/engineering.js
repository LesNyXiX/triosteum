  /* Инженерия: масштабный 2D-эскиз монтажной пластины из размеров. */
  var CAD_SAMPLE = { w:120, h:80, d:8, inset:12 };
  function cadNumber(n){ return Number(n).toLocaleString('ru-RU', { maximumFractionDigits:1 }); }
  function cadPlate(p){
    var items = [], k = Math.min(7, 690/p.w, 440/p.h), w = p.w*k, hh = p.h*k;
    var pageW = Math.ceil(Math.max(420,w+140)), pageH = Math.ceil(hh+195), x = (pageW-w)/2, y = 110;
    var ink = '#172637', mark = '#2563EB', metal = '#ECF4FF', dia = p.d*k, off = p.inset*k;
    function shape(t, name, left, top, width, height, style){
      var item = Object.assign({ id:veId(), t:t, name:name, x:left, y:top, w:width, h:height,
        r:0, stroke:ink, sw:2, fill:'none', op:1 }, style || {});
      if(t === 'text') veTextBox(item);
      items.push(item);
    }
    function line(name, a,b,c,d, color, sw){
      shape('line',name,Math.min(a,c),Math.min(b,d),Math.abs(c-a),Math.abs(d-b),{ flip:(c-a)*(d-b)<0, stroke:color, sw:sw || 1 });
    }
    function text(name, value, left, top, size, color){
      shape('text',name,left,top,0,size,{text:value,fs:size,fill:color,sw:0});
    }
    shape('rect','Контур пластины',x,y,w,hh,{fill:metal});
    [x+off,x+w-off].forEach(function(cx,i){
      [y+off,y+hh-off].forEach(function(cy,j){
        shape('ellipse','Отверстие '+(i*2+j+1),cx-dia/2,cy-dia/2,dia,dia,{fill:'#FFFFFF'});
      });
    });
    text('Заголовок','Монтажная пластина',24,16,19,ink);
    text('Размер по горизонтали',cadNumber(p.w)+' мм',x,53,14,mark);
    line('Ширина',x,y-23,x+w,y-23,mark,1.3);
    [x,x+w].forEach(function(at){ line('Выносная по ширине',at,y-30,at,y-4,mark); });
    text('Размер по вертикали',cadNumber(p.h)+' мм',x+w+18,y+Math.max(3,hh/2-9),13,mark);
    line('Высота',x+w+10,y,x+w+10,y+hh,mark,1.3);
    [y,y+hh].forEach(function(at){ line('Выносная по высоте',x+w+3,at,x+w+16,at,mark); });
    text('Параметры отверстий','4 × ⌀'+cadNumber(p.d)+' мм · отступ центров '+cadNumber(p.inset)+' мм',24,y+hh+31,13,ink);
    text('Назначение','Эскиз · размеры в мм · вид сверху',24,y+hh+54,12,'#475569');
    return { w:pageW,h:pageH,bg:'#FFFFFF',items:items };
  }
  function cadSave(p, dir){
    var name='Пластина '+cadNumber(p.w)+' × '+cadNumber(p.h)+' мм';
    return newFile('vector',name,cadPlate(p),dir);
  }
  function cadDialog(dir){
    if(ENV.id !== 'cad' || $('tsCadDialog')) return;
    var dialog=h('dialog',{id:'tsCadDialog','class':'ts-cad-dialog','aria-labelledby':'tsCadTitle'});
    var inputs = {};
    var fields=[['w','Ширина, мм',10],['h','Высота, мм',10],['d','Диаметр отверстий, мм',0.1],['inset','Отступ от краёв, мм',0.1]];
    var form=h('form',{'class':'ts-cad-form'},[
      h('h2',{id:'tsCadTitle',text:'Чертёж пластины'}),
      h('p',{text:'Введите размеры. Отступ меряется от края до центра каждого отверстия.'}),
      h('div',{'class':'ts-cad-fields'},fields.map(function(f){
        var input=h('input',{'class':'input',type:'number',inputmode:'decimal',min:f[2],max:1000,step:'0.1',required:''});
        input.value=CAD_SAMPLE[f[0]];inputs[f[0]]=input;
        return h('label',null,[h('span',{text:f[1]}),input]);
      }))
    ]);
    var error=h('p',{'class':'ts-cad-error',role:'alert'});
    form.appendChild(error);
    form.appendChild(h('div',{'class':'ts-cad-actions'},[
      h('button',{type:'button','class':'btn',text:'Отмена',on:{click:function(){dialog.close();}}}),
      h('button',{type:'submit','class':'btn primary',text:'Создать чертёж'})
    ]));
    var space=curId(), trigger=document.activeElement, created=false;
    form.addEventListener('submit',function(e){
      e.preventDefault();
      if(curId() !== space){ dialog.close(); return; }
      var p={w:inputs.w.valueAsNumber,h:inputs.h.valueAsNumber,d:inputs.d.valueAsNumber,inset:inputs.inset.valueAsNumber};
      if(p.inset <= p.d/2){error.textContent='Увеличьте отступ: отверстия выходят за край.';inputs.inset.focus();return;}
      if(2*p.inset+p.d >= Math.min(p.w,p.h)){error.textContent='Уменьшите отступ или диаметр: отверстия накладываются.';inputs.inset.focus();return;}
      created=true;dialog.close();cadSave(p,dir);
    });
    dialog.addEventListener('keydown',function(e){e.stopPropagation();});
    dialog.addEventListener('close',function(){
      dialog.remove();
      var target=created ? $('veView') : trigger;
      if(target && target.isConnected) target.focus();
    });
    document.body.appendChild(dialog);dialog.appendChild(form);dialog.showModal();inputs.w.focus();
  }
  function cadSeed(){
    newProj('Инженерия — пример',null,'cad');
    cadSave(CAD_SAMPLE,null);
  }
  gfxEnv('cad',{name:'Инженерия',short:'Инженерия',color:'#2563EB',theme:'graphite',newName:'Инженерия',
    types:['vector'],seed:cadSeed,ic:'<path d="M4 20V4h16v16zM7 16L17 6M7 8h2M15 16h2"/>',
    desc:'2D-эскиз монтажной пластины: габариты, четыре отверстия и размерные линии. Файл можно править и экспортировать в SVG.'});
  ENVS.cad.office.tabs=['desk'];
  ENVS.cad.office.starter={label:'Чертёж по размерам',open:cadDialog,
    hint:'Укажите габариты и отверстия пластины, чтобы получить редактируемый 2D-эскиз. Или откройте пример.'};
  ALLP = null;

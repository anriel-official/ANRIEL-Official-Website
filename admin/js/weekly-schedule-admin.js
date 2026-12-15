(() => {
  const $ = id => document.getElementById(id);
  const input = $('weeklyFile'), drop = $('weeklyDropzone'), preview = $('weeklyPreview');
  const publish = $('weeklyPublished'), message = $('weeklyMessage'), save = $('weeklySave'), remove = $('weeklyDelete');
  const bucket = 'news-images';
  let items = [], busy = false, ready = false, dirty = false;
  const notify = text => { message.textContent = text; };
  const release = item => { if (item.file) URL.revokeObjectURL(item.url); };
  function render() {
    preview.replaceChildren();
    items.forEach((item,i) => {
      const row = document.createElement('div');
      const img = document.createElement('img');
      img.src = item.url; img.alt = `週間スケジュール ${i+1}`;
      img.style.cssText = 'display:block;max-width:100%;max-height:280px;object-fit:contain;margin-bottom:8px';
      row.append(img);
      const button = (label, action, disabled=false) => {
        const b = document.createElement('button'); b.type='button'; b.className='reload-button'; b.textContent=label; b.disabled=busy||disabled; b.addEventListener('click',()=>{if(!busy){action();dirty=true;render();notify('保存すると反映されます');}}); row.append(b);
      };
      button('上へ',()=>{[items[i-1],items[i]]=[items[i],items[i-1]];},i===0);
      button('下へ',()=>{[items[i+1],items[i]]=[items[i],items[i+1]];},i===items.length-1);
      button('削除',()=>{release(item);items.splice(i,1);});
      preview.append(row);
    });
    save.disabled=remove.disabled=publish.disabled=input.disabled=busy||!ready;
  }
  function pick(files) {
    if (busy||!ready) return;
    let invalid=0;
    for(const file of files){
      if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>5*1024*1024){invalid++;continue;}
      items.push({file,url:URL.createObjectURL(file)});dirty=true;
    }
    input.value='';render();notify(invalid?'一部の画像を除外しました（対応形式・5MB以下を確認）':'保存すると反映されます');
  }
  drop.addEventListener('click',()=>{if(!busy&&ready)input.click();});
  drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!busy&&ready)input.click();}});
  input.addEventListener('change',()=>pick(input.files));
  publish.addEventListener('change',()=>{dirty=true;});
  drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('dragover');});
  drop.addEventListener('dragleave',()=>drop.classList.remove('dragover'));
  drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('dragover');pick(e.dataTransfer.files);});
  window.loadWeeklySchedule=async()=>{
    if(busy||dirty)return;
    busy=true;ready=false;render();notify('読み込み中...');
    try{
      const {data,error}=await supabaseClient.from('weekly_schedule_settings').select('image_url,image_path,images,published').eq('id',1).maybeSingle();
      if(error)throw error;
      items.forEach(release);
      items=(data?.images ?? (data?.image_url?[{url:data.image_url,path:data.image_path}]:[])).map(x=>({url:x.url,path:x.path}));
      publish.checked=!!data?.published;ready=true;notify(`${items.length}枚登録済み`);
    }catch(e){notify('読み込み失敗：'+e.message);}
    finally{busy=false;render();}
  };
  save.addEventListener('click',async()=>{
    if(busy||!ready)return;
    busy=true;render();notify('保存中...');const uploaded=[];
    try{
      const images=[];
      for(const item of items){
        if(!item.file){images.push({url:item.url,path:item.path??null});continue;}
        const file=await window.ANRIELImageOptimizer.optimize(item.file,'weekly');
        const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file.type];
        if(!ext)throw new Error('非対応の画像形式');
        const path=`weekly-schedule/${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const result=await supabaseClient.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
        if(result.error)throw result.error;
        uploaded.push(path);images.push({path,url:supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl});
      }
      const {error}=await supabaseClient.from('weekly_schedule_settings').upsert({id:1,images,image_url:images[0]?.url??null,image_path:images[0]?.path??null,published:publish.checked&&images.length>0},{onConflict:'id'});
      if(error)throw error;
      items.forEach(release);items=images;dirty=false;publish.checked=publish.checked&&items.length>0;notify('保存完了');
    }catch(e){if(uploaded.length){try{await supabaseClient.storage.from(bucket).remove(uploaded);}catch{}}notify('保存失敗：'+e.message);}
    finally{busy=false;render();}
  });
  remove.addEventListener('click',()=>{if(busy||!ready||!confirm('すべての画像を削除しますか？ 保存すると反映されます。'))return;items.forEach(release);items=[];publish.checked=false;dirty=true;render();notify('保存すると削除されます');});
  render();
})();

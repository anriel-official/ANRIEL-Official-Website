(async()=>{
  const section=document.getElementById('weeklySchedule');
  const template=document.getElementById('weeklyScheduleImage');
  if(!section||!template)return;
  try{
    const {data,error}=await supabaseClient.from('weekly_schedule_settings').select('images,image_url,published').eq('id',1).maybeSingle();
    if(error)throw error;
    if(!data?.published)return;
    const images=data.images??(data.image_url?[{url:data.image_url}]:[]);
    const fragment=document.createDocumentFragment();
    images.forEach((item,i)=>{
      if(!item?.url)return;
      const img=document.createElement('img');img.alt=`AN:RIEL 週間スケジュール ${i+1}`;img.loading='eager';img.hidden=true;
      img.style.display='none';img.style.marginBottom='20px';
      img.onload=()=>{img.hidden=false;img.style.display='block';section.hidden=false;};
      img.onerror=()=>img.remove();fragment.append(img);img.src=item.url;
    });
    template.replaceWith(fragment);
  }catch(error){console.error('[Weekly Schedule]',error);}
})();

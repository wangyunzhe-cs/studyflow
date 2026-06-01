(function(){
  'use strict';

  // ============ CONSTANTS ============
  const KEY='studyflow_v2';
  const DAY_NAMES=['周日','周一','周二','周三','周四','周五','周六'];
  const DEFAULT_TAGS=[
    {id:'js',name:'JavaScript',color:'#e87d2f',relatedTagIds:[],createdAt:''},
    {id:'css',name:'CSS',color:'#6b8a9e',relatedTagIds:[],createdAt:''},
    {id:'algo',name:'算法',color:'#5b8c5a',relatedTagIds:[],createdAt:''},
    {id:'py',name:'Python',color:'#d1443a',relatedTagIds:[],createdAt:''},
  ];

  // ============ STATE ============
  let S=loadState();
  let editId=null; let editType='';
  let selectedTagIds=[]; // For task form multi-select
  let bannerDismissed=false;

  function defaultState(){
    const now=new Date().toISOString();
    return {
      plans:[],
      tags:JSON.parse(JSON.stringify(DEFAULT_TAGS)).map(t=>({...t,createdAt:now})),
      tasks:[],
      lastVisit:now,
      weeklyHistory:{}
    };
  }
  function loadState(){
    try{const r=localStorage.getItem(KEY);if(!r)return defaultState();const p=JSON.parse(r);if(!p||!Array.isArray(p.plans)||!Array.isArray(p.tags)||!Array.isArray(p.tasks))return defaultState();if(!p.weeklyHistory)p.weeklyHistory={};return p;}catch(e){return defaultState();}
  }
  function saveState(){S.lastVisit=new Date().toISOString();try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){toast('存储空间不足，请清理数据','error');}}
  function uid(){return 'id_'+Date.now().toString(36)+'_'+Math.random().toString(36).substring(2,8);}

  // ============ HELPERS ============
  function todayStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function fmtDate(iso){if(!iso)return '—';const d=new Date(iso+'T00:00:00');return d.getFullYear()+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getDate()).padStart(2,'0');}
  function daysUntil(due){const t=new Date(todayStr()+'T00:00:00');const d=new Date(due+'T00:00:00');return Math.ceil((d-t)/(86400000));}
  function isOverdue(due,status){if(status==='completed'||status==='archived')return false;return daysUntil(due)<0;}
  function deadlineLevel(due,status){if(status==='completed'||status==='archived')return'none';const d=daysUntil(due);if(d<0)return'overdue';if(d<=3)return'coral';if(d<=7)return'amber';return'none';}
  function statusLabel(due,status){if(status==='completed')return'completed';const d=daysUntil(due);if(d<0)return'overdue';if(d<=3)return'due-soon';return'on-track';}
  function esc(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML;}
  function tagById(id){return S.tags.find(t=>t.id===id);}
  function planById(id){return S.plans.find(p=>p.id===id);}
  function hx(c){return parseInt(c.slice(1),16);}
  function tagBg(c){const r=hx(c.slice(1,3)),g=hx(c.slice(3,5)),b=hx(c.slice(5,7));return `rgba(${r},${g},${b},0.15)`;}
  function tagBorder(c){const r=hx(c.slice(1,3)),g=hx(c.slice(3,5)),b=hx(c.slice(5,7));return `rgba(${r},${g},${b},0.35)`;}

  // ============ TOAST ============
  function toast(msg,type){
    type=type||'info';const ct=document.getElementById('toastContainer');const el=document.createElement('div');el.className='toast '+type;
    let ico='ti-info-circle';if(type==='success')ico='ti-circle-check';else if(type==='warning')ico='ti-alert-triangle';else if(type==='error')ico='ti-x';
    el.innerHTML=`<i class="ti ${ico}" aria-hidden="true"></i> ${esc(msg)}`;ct.appendChild(el);
    requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('show')));
    setTimeout(()=>{el.classList.remove('show');setTimeout(()=>el.remove(),300);},2800);
  }

  // ============ WEEKLY HISTORY ============
  function ensureHistory(){if(!S.weeklyHistory)S.weeklyHistory={};const t=todayStr();if(!S.weeklyHistory[t])S.weeklyHistory[t]={completed:0,added:0};}
  function last7Days(){const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const data=S.weeklyHistory?.[k]||{completed:0,added:0};days.push({key:k,label:DAY_NAMES[d.getDay()],...data});}return days;}

  // ============ NAVIGATION ============
  function switchView(name){
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(t=>{t.classList.remove('active');t.setAttribute('aria-selected','false');});
    const view=document.getElementById('view-'+name);if(view)view.classList.add('active');
    const tab=document.querySelector(`.nav-tab[data-view="${name}"]`);if(tab){tab.classList.add('active');tab.setAttribute('aria-selected','true');}
    renderAll();
  }
  window.switchView=switchView;
  document.querySelectorAll('.nav-tab').forEach(tab=>{tab.addEventListener('click',()=>switchView(tab.dataset.view));});

  // ============ MODALS ============
  function openModal(type,editIdParam){
    editId=editIdParam||null;editType=type;
    const overlay=document.getElementById('modal-'+type);
    const titleEl=document.getElementById('modalTitle-'+type);

    if(type==='task'){
      document.getElementById('form-task').reset();
      document.getElementById('ft-id').value='';document.getElementById('ft-title-err').textContent='';document.getElementById('ft-due-err').textContent='';
      document.querySelectorAll('#form-task .form-input.error').forEach(e=>e.classList.remove('error'));
      document.getElementById('ft-progress-row').style.display='none';
      document.getElementById('ft-delete-btn').style.display='none';
      selectedTagIds=[];
      document.getElementById('ft-reminder').checked=false;
      // Populate plan dropdown
      const ps=document.getElementById('ft-plan');ps.innerHTML='<option value="">无（独立任务）</option>'+S.plans.map(p=>`<option value="${p.id}">${esc(p.title)}</option>`).join('');
      renderTagMultiSelect();

      if(editId){
        const t=S.tasks.find(x=>x.id===editId);if(!t){closeModal(type);return;}
        titleEl.textContent='编辑任务';
        document.getElementById('ft-id').value=t.id;
        document.getElementById('ft-title').value=t.title;
        document.getElementById('ft-desc').value=t.description||'';
        document.getElementById('ft-plan').value=t.planId||'';
        document.getElementById('ft-priority').value=t.priority;
        document.getElementById('ft-due').value=t.dueDate;
        document.getElementById('ft-hours').value=t.estimatedHours||'';
        document.getElementById('ft-reminder').checked=!!t.reminderEnabled;
        selectedTagIds=[...t.tagIds];
        document.getElementById('ft-progress-row').style.display='grid';
        document.getElementById('ft-progress').value=t.progress;
        document.getElementById('ft-progress-val').textContent=t.progress+'%';
        document.getElementById('ft-status').value=t.status;
        document.getElementById('ft-delete-btn').style.display='flex';
        renderTagMultiSelect();
      }else{
        titleEl.textContent='新建任务';
        document.getElementById('ft-due').value=todayStr();
        document.getElementById('ft-progress').value=0;document.getElementById('ft-progress-val').textContent='0%';
        document.getElementById('ft-status').value='not-started';
      }
    }else if(type==='plan'){
      document.getElementById('form-plan').reset();
      document.getElementById('fp-id').value='';document.getElementById('fp-title-err').textContent='';
      document.getElementById('fp-delete-btn').style.display='none';
      if(editId){
        const p=S.plans.find(x=>x.id===editId);if(!p){closeModal(type);return;}
        titleEl.textContent='编辑计划';
        document.getElementById('fp-id').value=p.id;
        document.getElementById('fp-title').value=p.title;
        document.getElementById('fp-desc').value=p.description||'';
        document.getElementById('fp-color').value=p.color;
        document.getElementById('fp-delete-btn').style.display='flex';
      }else{titleEl.textContent='新建计划';document.getElementById('fp-color').value='#6b8a9e';}
    }else if(type==='tag'){
      document.getElementById('form-tag').reset();
      document.getElementById('fg-id').value='';document.getElementById('fg-name-err').textContent='';
      document.getElementById('fg-delete-btn').style.display='none';
      if(editId){
        const tg=S.tags.find(x=>x.id===editId);if(!tg){closeModal(type);return;}
        titleEl.textContent='编辑标签';
        document.getElementById('fg-id').value=tg.id;
        document.getElementById('fg-name').value=tg.name;
        document.getElementById('fg-color').value=tg.color;
        document.getElementById('fg-delete-btn').style.display='flex';
      }else{titleEl.textContent='新建标签';document.getElementById('fg-color').value='#6b8a9e';}
    }

    overlay.classList.add('open');document.body.style.overflow='hidden';
    setTimeout(()=>{const first=overlay.querySelector('input[type=text],input[type=search],input[type=date]');if(first)first.focus();},150);
  }
  window.openModal=openModal;

  function closeModal(type){
    const overlay=document.getElementById('modal-'+type);
    overlay.classList.remove('open');document.body.style.overflow='';
    editId=null;editType='';
    if(type==='task'){selectedTagIds=[];renderTagMultiSelect();}
    if(type==='tag'){document.getElementById('relationEditor').style.display='none';}
  }
  window.closeModal=closeModal;

  document.querySelectorAll('.modal-overlay').forEach(ov=>{ov.addEventListener('click',function(e){if(e.target===this)closeModal(this.id.replace('modal-',''));});});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){document.querySelectorAll('.modal-overlay.open').forEach(ov=>closeModal(ov.id.replace('modal-','')));}});

  function deleteFromModal(type){
    if(!editId)return;
    if(!confirm('确定要删除吗？此操作无法撤销。'))return;
    if(type==='task'){S.tasks=S.tasks.filter(t=>t.id!==editId);toast('任务已删除','info');}
    else if(type==='plan'){S.tasks.forEach(t=>{if(t.planId===editId)t.planId=null;});S.plans=S.plans.filter(p=>p.id!==editId);toast('计划已删除，关联任务已保留','info');}
    else if(type==='tag'){S.tasks.forEach(t=>{t.tagIds=t.tagIds.filter(tid=>tid!==editId);});S.tags.forEach(t=>{t.relatedTagIds=t.relatedTagIds.filter(rid=>rid!==editId);});S.tags=S.tags.filter(t=>t.id!==editId);toast('标签已删除，关联关系已清理','info');}
    saveState();closeModal(type);renderAll();
  }
  window.deleteFromModal=deleteFromModal;

  // ============ TAG MULTI-SELECT ============
  function renderTagMultiSelect(){
    const container=document.getElementById('tagMultiSelect');
    const placeholder=document.getElementById('tagPlaceholder');
    container.querySelectorAll('.tag-pill').forEach(p=>p.remove());
    if(selectedTagIds.length===0){placeholder.style.display='inline';}
    else{placeholder.style.display='none';selectedTagIds.forEach(tid=>{const tg=tagById(tid);if(!tg)return;const pill=document.createElement('span');pill.className='tag-pill';pill.style.backgroundColor=tagBg(tg.color);pill.style.borderColor=tagBorder(tg.color);pill.style.color=tg.color;pill.innerHTML=`${esc(tg.name)}<button type="button" onclick="event.stopPropagation();removeTagFromSelection('${tid}')" aria-label="移除标签 ${esc(tg.name)}"><i class="ti ti-x" aria-hidden="true"></i></button>`;container.insertBefore(pill,placeholder);});}
  }
  window.removeTagFromSelection=function(tid){selectedTagIds=selectedTagIds.filter(id=>id!==tid);renderTagMultiSelect();};

  function toggleTagDropdown(){
    const dd=document.getElementById('tagDropdown');
    const isOpen=dd.classList.contains('open');
    if(isOpen){dd.classList.remove('open');return;}
    const available=S.tags.filter(t=>!selectedTagIds.includes(t.id));
    if(available.length===0){dd.innerHTML=`<div style="padding:12px;color:var(--text-tertiary);font-size:var(--text-xs);text-align:center;">所有标签已选中</div>`;}
    else{dd.innerHTML=available.map(t=>`<div class="tag-select-option" onclick="event.stopPropagation();addTagToSelection('${t.id}')"><span class="dot" style="background:${t.color};"></span>${esc(t.name)}</div>`).join('');}
    dd.classList.add('open');
  }
  window.addTagToSelection=function(tid){if(!selectedTagIds.includes(tid)){selectedTagIds.push(tid);renderTagMultiSelect();}document.getElementById('tagDropdown').classList.remove('open');};

  document.getElementById('tagMultiSelect').addEventListener('click',toggleTagDropdown);
  document.addEventListener('click',function(e){if(!document.getElementById('tagMultiSelect').contains(e.target)&&!document.getElementById('tagDropdown').contains(e.target)){document.getElementById('tagDropdown').classList.remove('open');}});

  // ============ FORM SUBMISSIONS ============
  document.getElementById('form-task').addEventListener('submit',function(e){e.preventDefault();
    const title=document.getElementById('ft-title').value.trim();
    const due=document.getElementById('ft-due').value;
    let ok=true;
    document.getElementById('ft-title').classList.remove('error');document.getElementById('ft-due').classList.remove('error');
    document.getElementById('ft-title-err').textContent='';document.getElementById('ft-due-err').textContent='';
    if(!title){document.getElementById('ft-title').classList.add('error');document.getElementById('ft-title-err').textContent='请输入任务标题';ok=false;}
    if(!due){document.getElementById('ft-due').classList.add('error');document.getElementById('ft-due-err').textContent='请选择截止日期';ok=false;}
    if(!ok)return;

    const now=new Date().toISOString();
    const data={
      title,description:document.getElementById('ft-desc').value.trim(),
      planId:document.getElementById('ft-plan').value||null,
      tagIds:[...selectedTagIds],
      priority:document.getElementById('ft-priority').value,
      dueDate:due,estimatedHours:parseFloat(document.getElementById('ft-hours').value)||0,
      progress:parseInt(document.getElementById('ft-progress').value)||0,
      status:document.getElementById('ft-status').value||'not-started',
      reminderEnabled:document.getElementById('ft-reminder').checked,
      reflectionNote:'',resolvedAt:null
    };

    if(editId){
      const idx=S.tasks.findIndex(t=>t.id===editId);if(idx>=0){const oldStatus=S.tasks[idx].status;S.tasks[idx]={...S.tasks[idx],...data,updatedAt:now};if(oldStatus!=='completed'&&data.status==='completed'){ensureHistory();S.weeklyHistory[todayStr()].completed++;}toast('任务已更新','success');}
    }else{
      S.tasks.push({id:uid(),...data,createdAt:now,updatedAt:now});
      ensureHistory();S.weeklyHistory[todayStr()].added++;
      toast('任务已创建','success');
    }
    saveState();closeModal('task');selectedTagIds=[];renderAll();
  });

  document.getElementById('form-plan').addEventListener('submit',function(e){e.preventDefault();
    const title=document.getElementById('fp-title').value.trim();
    if(!title){document.getElementById('fp-title').classList.add('error');document.getElementById('fp-title-err').textContent='请输入计划名称';return;}
    document.getElementById('fp-title').classList.remove('error');document.getElementById('fp-title-err').textContent='';
    const now=new Date().toISOString();
    const data={title,description:document.getElementById('fp-desc').value.trim(),color:document.getElementById('fp-color').value};
    if(editId){const idx=S.plans.findIndex(p=>p.id===editId);if(idx>=0){S.plans[idx]={...S.plans[idx],...data,updatedAt:now};toast('计划已更新','success');}}
    else{S.plans.push({id:uid(),...data,createdAt:now,updatedAt:now});toast('计划已创建','success');}
    saveState();closeModal('plan');renderAll();
  });

  document.getElementById('form-tag').addEventListener('submit',function(e){e.preventDefault();
    const name=document.getElementById('fg-name').value.trim();
    if(!name){document.getElementById('fg-name').classList.add('error');document.getElementById('fg-name-err').textContent='请输入标签名称';return;}
    document.getElementById('fg-name').classList.remove('error');document.getElementById('fg-name-err').textContent='';
    const now=new Date().toISOString();
    const data={name,color:document.getElementById('fg-color').value};
    if(editId){const idx=S.tags.findIndex(t=>t.id===editId);if(idx>=0){S.tags[idx]={...S.tags[idx],...data};toast('标签已更新','success');}}
    else{S.tags.push({id:uid(),...data,relatedTagIds:[],createdAt:now});toast('标签已创建','success');}
    saveState();closeModal('tag');renderAll();
  });

  // Slider label
  document.getElementById('ft-progress').addEventListener('input',function(){document.getElementById('ft-progress-val').textContent=this.value+'%';});

  // ============ RENDER: HEADER DATE ============
  function renderHeaderDate(){
    const now=new Date();
    document.getElementById('headerDate').textContent=DAY_NAMES[now.getDay()]+' '+now.getFullYear()+'年'+(now.getMonth()+1)+'月'+now.getDate()+'日';
    document.getElementById('headerDate').setAttribute('datetime',todayStr());
  }

  // ============ RENDER: STATS ============
  function renderStats(){
    const active=S.tasks.filter(t=>t.status!=='completed'&&t.status!=='archived');
    const total=S.tasks.filter(t=>t.status!=='archived').length;
    const inProg=active.filter(t=>!isOverdue(t.dueDate,t.status)).length;
    const dueSoon=active.filter(t=>{if(isOverdue(t.dueDate,t.status))return false;const d=daysUntil(t.dueDate);return d>=0&&d<=3;}).length;
    const overdue=active.filter(t=>isOverdue(t.dueDate,t.status)).length;

    const grid=document.getElementById('statsGrid');
    grid.innerHTML=[
      {label:'全部任务',val:total,cls:'card-total'},
      {label:'进行中',val:inProg,cls:'card-progress'},
      {label:'临近截止',val:dueSoon,cls:'card-due'},
      {label:'已过期',val:overdue,cls:'card-overdue'},
    ].map(s=>`<div class="stat-card ${s.cls}"><span class="stat-card-label">${s.label}</span><span class="stat-card-value mono">${s.val}</span></div>`).join('');

    document.getElementById('planBadge').textContent=S.plans.length;
    document.getElementById('tagBadge').textContent=S.tags.length;
    document.getElementById('taskBadge').textContent=total;
  }

  // ============ RENDER: SPOTLIGHT ============
  function renderSpotlight(){
    const overdue=S.tasks.filter(t=>isOverdue(t.dueDate,t.status));
    const container=document.getElementById('spotlightContainer');
    if(overdue.length===0){
      container.innerHTML=`<div class="spotlight"><div class="spotlight-header"><h2 class="spotlight-title"><i class="ti ti-check" style="color:var(--sage);" aria-hidden="true"></i> 过期事项聚焦</h2><span class="spotlight-count mono">0</span></div><div class="spotlight-empty"><i class="ti ti-check" style="font-size:32px;color:var(--sage);opacity:0.5;" aria-hidden="true"></i><p style="font-weight:600;margin-top:8px;">暂无过期任务</p><p style="font-size:var(--text-xs);">所有任务都在计划轨道上</p></div></div>`;
    }else{
      container.innerHTML=`
        <div class="spotlight">
          <div class="spotlight-header"><h2 class="spotlight-title"><i class="ti ti-alert-triangle" style="color:var(--coral);" aria-hidden="true"></i> 过期事项聚焦</h2><span class="spotlight-count mono">${overdue.length}</span></div>
          <div class="spotlight-list">${overdue.map(t=>{const d=Math.abs(daysUntil(t.dueDate));return`
            <div class="spotlight-item">
              <div class="spotlight-item-info"><div class="spotlight-item-title">${esc(t.title)}</div><div class="spotlight-item-meta">过期 ${d} 天 · ${fmtDate(t.dueDate)} · ${(t.tagIds||[]).map(tid=>tagById(tid)?.name||'').filter(Boolean).join(', ')||'无标签'}</div></div>
              <div class="spotlight-item-actions">
                <button class="btn btn-sm btn-primary" onclick="resolveOverdue('${t.id}','reschedule')"><i class="ti ti-calendar-plus" aria-hidden="true"></i> <span>改期</span></button>
                <button class="btn btn-sm btn-secondary" onclick="resolveOverdue('${t.id}','complete')"><i class="ti ti-check" aria-hidden="true"></i> <span>完成</span></button>
                <button class="btn btn-sm btn-ghost" onclick="resolveOverdue('${t.id}','archive')"><i class="ti ti-archive" aria-hidden="true"></i> <span>归档</span></button>
              </div>
            </div>`;}).join('')}</div>
        </div>`;
    }

    // Reminder banner
    const remindedTasks=overdue.filter(t=>t.reminderEnabled);
    const banner=document.getElementById('reminderBanner');
    if(remindedTasks.length>0&&!bannerDismissed){
      document.getElementById('reminderBannerText').textContent=`您有 ${remindedTasks.length} 项开启了提醒的过期任务需要处理`;
      banner.style.display='flex';
    }else{banner.style.display='none';}
  }
  window.dismissBanner=function(){bannerDismissed=true;document.getElementById('reminderBanner').style.display='none';};

  // ============ RENDER: CHARTS ============
  function renderCharts(){
    const grid=document.getElementById('chartsGrid');
    const tasks=S.tasks.filter(t=>t.status!=='archived');
    const total=tasks.length;
    const completed=tasks.filter(t=>t.status==='completed').length;
    const pct=total>0?Math.round((completed/total)*100):0;

    // Donut
    let donutHTML;
    if(total===0){
      donutHTML=`<div class="chart-panel"><span class="chart-label">完成率</span><div class="chart-empty"><i class="ti ti-chart-donut" style="font-size:40px;color:var(--text-tertiary);" aria-hidden="true"></i><p style="font-size:var(--text-xs);">暂无数据</p></div></div>`;
    }else{
      const r=82;const circ=2*Math.PI*r;const off=circ-(pct/100)*circ;
      donutHTML=`<div class="chart-panel"><span class="chart-label">完成率</span><div class="donut-wrap"><svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="完成率 ${pct}%"><circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--bg-muted)" stroke-width="14"/><circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--sage)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 110 110)" style="transition:stroke-dashoffset 0.8s var(--ease-out);"/></svg><div class="donut-center"><div class="donut-value">${pct}<span style="font-size:0.5em;">%</span></div><div class="donut-label">${completed}/${total} 项完成</div></div></div></div>`;
    }

    // Bar
    const days=last7Days();const hasData=days.some(d=>d.completed>0||d.added>0);let barHTML;
    if(!hasData){
      barHTML=`<div class="chart-panel"><span class="chart-label">本周活跃度</span><div class="chart-empty"><i class="ti ti-chart-bar" style="font-size:40px;color:var(--text-tertiary);" aria-hidden="true"></i><p style="font-size:var(--text-xs);">本周暂无活动记录</p></div></div>`;
    }else{
      const maxV=Math.max(...days.map(d=>d.completed+d.added),1);
      const bw=32;const padding=30;const w=days.length*(bw+14)+padding*2;const h=170;const base=h-25;
      let bars='';
      days.forEach((d,i)=>{
        const x=padding+i*(bw+14);const ch=(d.completed/maxV)*(h-45);const ah=(d.added/maxV)*(h-45);
        if(d.added>0)bars+=`<rect x="${x}" y="${base-ah}" width="${bw}" height="${ah}" rx="3" fill="var(--steel)" opacity="0.3"><title>新增 ${d.added} 项</title></rect>`;
        if(d.completed>0)bars+=`<rect x="${x}" y="${base-ch}" width="${bw}" height="${ch}" rx="3" fill="var(--sage)"><title>完成 ${d.completed} 项</title></rect>`;
        bars+=`<rect x="${x}" y="0" width="${bw}" height="${h}" fill="transparent"><title>${d.label}: 完成${d.completed} 新增${d.added}</title></rect>`;
        bars+=`<text x="${x+bw/2}" y="${h-6}" text-anchor="middle" fill="var(--text-secondary)" font-size="10" font-family="var(--font-sans)">${d.label}</text>`;
        if(d.completed+d.added>0){const topY=Math.min(base-ch,base-ah)-5;bars+=`<text x="${x+bw/2}" y="${topY}" text-anchor="middle" fill="var(--text-primary)" font-size="9" font-family="var(--font-mono)" font-weight="600">${d.completed+d.added}</text>`;}
      });
      bars+=`<line x1="${padding-5}" y1="${base}" x2="${padding+days.length*(bw+14)}" y2="${base}" stroke="var(--border)" stroke-width="1"/>`;
      barHTML=`<div class="chart-panel"><span class="chart-label">本周活跃度</span><svg viewBox="0 0 ${w} ${h}" width="100%" height="180" role="img" aria-label="本周活跃度" style="max-width:400px;"><rect x="${padding}" y="4" width="8" height="8" rx="2" fill="var(--sage)"/><text x="${padding+12}" y="12" fill="var(--text-secondary)" font-size="10" font-family="var(--font-sans)">完成</text><rect x="${padding+40}" y="4" width="8" height="8" rx="2" fill="var(--steel)" opacity="0.3"/><text x="${padding+52}" y="12" fill="var(--text-secondary)" font-size="10" font-family="var(--font-sans)">新增</text>${bars}</svg></div>`;
    }
    grid.innerHTML=donutHTML+barHTML;
  }

  // ============ RENDER: PLANS ============
  function renderPlans(){
    const grid=document.getElementById('planGrid');document.getElementById('planCountLabel').textContent='共 '+S.plans.length+' 个计划';
    if(S.plans.length===0){grid.innerHTML=`<div class="empty-state"><img class="empty-state-img" src="https://picsum.photos/id/30/400/280" alt="空白的计划板" loading="lazy"><h3>创建你的第一个学习计划</h3><p>计划将相关任务组织在一起，自动追踪整体进度</p><button class="btn btn-primary btn-lg" onclick="openModal('plan')"><i class="ti ti-plus" aria-hidden="true"></i> 新建计划</button></div>`;return;}

    grid.innerHTML=S.plans.map(p=>{
      const tasks=S.tasks.filter(t=>t.planId===p.id&&t.status!=='archived');
      const done=tasks.filter(t=>t.status==='completed').length;
      const pct=tasks.length>0?Math.round((done/tasks.length)*100):0;
      return`<div class="card plan-card" style="border-top-color:${p.color};" onclick="openModal('plan','${p.id}')" tabindex="0" onkeydown="if(event.key==='Enter')openModal('plan','${p.id}')">
        <span class="plan-card-title">${esc(p.title)}</span>
        <span class="plan-card-desc">${esc(p.description||'暂无描述')}</span>
        <div class="plan-progress-bar"><div class="plan-progress-fill" style="width:${pct}%;background:${pct===100?'var(--sage)':p.color};"></div></div>
        <span class="plan-card-meta mono">${done}/${tasks.length} 完成 · ${pct}%</span>
      </div>`;
    }).join('');
  }

  // ============ RENDER: TAGS ============
  function renderTags(){
    const grid=document.getElementById('tagGrid');document.getElementById('tagCountLabel').textContent='共 '+S.tags.length+' 个标签';
    if(S.tags.length===0){grid.innerHTML=`<div class="empty-state"><img class="empty-state-img" src="https://picsum.photos/id/26/400/280" alt="空白标签页" loading="lazy"><h3>创建标签来组织知识</h3><p>标签支持多重绑定，并可建立标签间的关联关系</p><button class="btn btn-primary btn-lg" onclick="openModal('tag')"><i class="ti ti-plus" aria-hidden="true"></i> 新建标签</button></div>`;return;}
    grid.innerHTML=S.tags.map(t=>{
      const taskCount=S.tasks.filter(tk=>tk.tagIds&&tk.tagIds.includes(t.id)&&tk.status!=='archived').length;
      const relCount=(t.relatedTagIds||[]).length;
      return`<div class="card tag-card">
        <span class="tag-card-color" style="background:${t.color};" aria-hidden="true"></span>
        <span class="tag-card-name">${esc(t.name)}</span>
        <span class="tag-card-links">${taskCount} 个任务 · ${relCount} 个关联标签</span>
        <div class="tag-card-actions">
          <button class="btn btn-sm btn-secondary" onclick="event.stopPropagation();openModal('tag','${t.id}')"><i class="ti ti-edit" aria-hidden="true"></i> 编辑</button>
          <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();openRelationEditor('${t.id}')"><i class="ti ti-link" aria-hidden="true"></i> 关联</button>
        </div>
      </div>`;
    }).join('');
  }

  // ============ TAG RELATIONSHIP EDITOR ============
  window.openRelationEditor=function(tagId){
    const tag=S.tags.find(t=>t.id===tagId);if(!tag)return;
    const ed=document.getElementById('relationEditor');
    const others=S.tags.filter(t=>t.id!==tagId);
    if(others.length===0){ed.style.display='block';ed.innerHTML=`<div class="relation-editor-title">关联标签: ${esc(tag.name)}</div><p style="color:var(--text-tertiary);font-size:var(--text-sm);">暂无可关联的其他标签，请先创建更多标签</p>`;return;}
    ed.style.display='block';
    ed.innerHTML=`
      <div class="relation-editor-title"><i class="ti ti-link" aria-hidden="true"></i> 编辑关联: <strong>${esc(tag.name)}</strong></div>
      <div class="relation-grid">${others.map(o=>{const checked=tag.relatedTagIds&&tag.relatedTagIds.includes(o.id);return`<label class="relation-check"><input type="checkbox" value="${o.id}" ${checked?'checked':''}><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${o.color};flex-shrink:0;" aria-hidden="true"></span>${esc(o.name)}</label>`;}).join('')}</div>
      <div class="relation-editor-actions">
        <button class="btn btn-secondary btn-sm" onclick="document.getElementById('relationEditor').style.display='none';">取消</button>
        <button class="btn btn-primary btn-sm" id="saveRelationsBtn">保存关联</button>
      </div>`;
    document.getElementById('saveRelationsBtn').addEventListener('click',function(){
      const checks=ed.querySelectorAll('input[type=checkbox]');
      const newRels=[];checks.forEach(c=>{if(c.checked)newRels.push(c.value);});
      // Update bidirectionally
      const oldRels=tag.relatedTagIds||[];
      // Add new links
      newRels.forEach(rid=>{if(!oldRels.includes(rid)){tag.relatedTagIds.push(rid);const other=S.tags.find(t=>t.id===rid);if(other&&!other.relatedTagIds.includes(tagId))other.relatedTagIds.push(tagId);}});
      // Remove unlinked
      oldRels.forEach(rid=>{if(!newRels.includes(rid)){tag.relatedTagIds=tag.relatedTagIds.filter(r=>r!==rid);const other=S.tags.find(t=>t.id===rid);if(other)other.relatedTagIds=other.relatedTagIds.filter(r=>r!==tagId);}});
      saveState();ed.style.display='none';renderTags();toast('标签关联已更新','success');
    });
    ed.scrollIntoView({behavior:'smooth'});
  };

  // ============ RENDER: TASKS ============
  function renderTasks(){
    const filter=document.querySelector('#filterGroup .chip.active')?.dataset.filter||'all';
    let tasks=[...S.tasks];

    // Filter by status
    if(filter==='all'){tasks=tasks.filter(t=>t.status!=='archived');}
    else if(filter==='overdue'){tasks=tasks.filter(t=>isOverdue(t.dueDate,t.status));}
    else{tasks=tasks.filter(t=>t.status===filter);}

    // For non-overdue filter, hide overdue from main list
    if(filter!=='overdue'&&filter!=='completed'){tasks=tasks.filter(t=>!isOverdue(t.dueDate,t.status)||t.status==='completed'||t.status==='archived');}

    // Search
    const q=document.getElementById('taskSearch').value.trim().toLowerCase();
    if(q){tasks=tasks.filter(t=>t.title.toLowerCase().includes(q)||(t.description||'').toLowerCase().includes(q));}

    // Tag filter
    const tf=document.getElementById('taskTagFilter').value;
    if(tf!=='all'){tasks=tasks.filter(t=>t.tagIds&&t.tagIds.includes(tf));}

    // Plan filter
    const pf=document.getElementById('taskPlanFilter').value;
    if(pf!=='all'){tasks=tasks.filter(t=>t.planId===pf);}

    // Sort
    const sort=document.getElementById('taskSort').value;
    tasks.sort((a,b)=>{
      switch(sort){
        case'date-desc':return(b.dueDate||'').localeCompare(a.dueDate||'');
        case'date-asc':return(a.dueDate||'').localeCompare(b.dueDate||'');
        case'priority':{const p={high:3,medium:2,low:1};return(p[b.priority]||0)-(p[a.priority]||0);}
        case'title':return a.title.localeCompare(b.title,'zh');
        case'progress':return b.progress-a.progress;
        default:return 0;
      }
    });

    const grid=document.getElementById('taskGrid');document.getElementById('taskCountLabel').textContent='共 '+tasks.length+' 项任务';

    // Update tag/plan filter dropdowns
    const tagSel=document.getElementById('taskTagFilter');const curTag=tagSel.value;
    tagSel.innerHTML='<option value="all">全部标签</option>'+S.tags.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('');
    if(S.tags.some(t=>t.id===curTag))tagSel.value=curTag;else tagSel.value='all';

    const planSel=document.getElementById('taskPlanFilter');const curPlan=planSel.value;
    planSel.innerHTML='<option value="all">全部计划</option>'+S.plans.map(p=>`<option value="${p.id}">${esc(p.title)}</option>`).join('');
    if(S.plans.some(p=>p.id===curPlan))planSel.value=curPlan;else planSel.value='all';

    if(tasks.length===0&&!q&&filter==='all'&&tf==='all'&&pf==='all'){
      grid.innerHTML=`<div class="empty-state"><img class="empty-state-img" src="https://picsum.photos/id/20/400/320" alt="安静的学习角落" loading="lazy"><h3>开始你的学习之旅</h3><p>点击「新建」按钮，添加你的第一个学习任务</p><button class="btn btn-primary btn-lg" onclick="openModal('task')"><i class="ti ti-plus" aria-hidden="true"></i> 添加第一个任务</button></div>`;return;
    }
    if(tasks.length===0){
      grid.innerHTML=`<div class="empty-state"><img class="empty-state-img" src="https://picsum.photos/id/26/400/320" alt="空无一物" loading="lazy"><h3>未找到匹配任务</h3><p>尝试调整筛选条件或搜索关键词</p></div>`;return;
    }

    grid.innerHTML=tasks.map(t=>{
      const lvl=deadlineLevel(t.dueDate,t.status);let cls='';if(lvl==='amber')cls=' warn-amber';else if(lvl==='coral')cls=' warn-coral';if(t.status==='completed')cls=' completed';
      const st=statusLabel(t.dueDate,t.status);
      let stHTML='';const days=daysUntil(t.dueDate);
      if(st==='on-track')stHTML=`<span class="status-indicator status-on-track">正常</span>`;
      else if(st==='due-soon')stHTML=`<span class="status-indicator status-due-soon">${days===0?'今天截止':days===1?'明天截止':days+'天内截止'}</span>`;
      else if(st==='overdue')stHTML=`<span class="status-indicator status-overdue">已过期</span>`;
      else if(st==='completed')stHTML=`<span class="status-indicator status-completed">已完成</span>`;

      const tags=(t.tagIds||[]).map(tid=>tagById(tid)).filter(Boolean);
      const tagsHTML=tags.map(tg=>`<span class="tag-badge" style="background:${tagBg(tg.color)};border-color:${tagBorder(tg.color)};color:${tg.color};">${esc(tg.name)}</span>`).join('');

      const plan=planById(t.planId);
      const pctFill=t.progress||0;const barDone=t.status==='completed'?' done':'';

      return`<div class="card task-card${cls}" onclick="openModal('task','${t.id}')" tabindex="0" onkeydown="if(event.key==='Enter')openModal('task','${t.id}')" role="listitem">
        <div class="task-card-header">
          <span class="task-priority-dot ${t.priority}" aria-label="优先级: ${t.priority==='high'?'高':t.priority==='medium'?'中':'低'}"></span>
          <span class="task-title-text">${esc(t.title)}</span>
          ${stHTML}
        </div>
        ${tags.length>0?`<div class="task-tags">${tagsHTML}</div>`:`<span style="font-size:10px;color:var(--text-tertiary);">无标签</span>`}
        ${plan?`<span style="font-size:10px;color:var(--text-tertiary);"><i class="ti ti-folder" aria-hidden="true"></i> ${esc(plan.title)}</span>`:''}
        <div class="progress-bar-sm"><div class="progress-fill-sm${barDone}" style="width:${pctFill}%;" role="progressbar" aria-valuenow="${pctFill}" aria-valuemin="0" aria-valuemax="100"></div></div>
        <div class="task-card-footer">
          <span class="task-due-row"><i class="ti ti-calendar" aria-hidden="true"></i> ${fmtDate(t.dueDate)}</span>
          <span class="progress-pct">${pctFill}%</span>
        </div>
      </div>`;
    }).join('');
  }

  // ============ RENDER: RECENT TASKS (Dashboard) ============
  function renderRecentTasks(){
    const grid=document.getElementById('recentTasks');
    const recent=S.tasks.filter(t=>t.status!=='archived').sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5);
    if(recent.length===0){grid.innerHTML=`<div class="empty-state"><p style="color:var(--text-tertiary);">暂无任务</p></div>`;return;}
    grid.innerHTML=recent.map(t=>{
      const lvl=deadlineLevel(t.dueDate,t.status);let cls='';if(lvl==='amber')cls=' warn-amber';else if(lvl==='coral')cls=' warn-coral';if(t.status==='completed')cls=' completed';
      const st=statusLabel(t.dueDate,t.status);let stHTML='';
      if(st==='due-soon')stHTML=`<span class="status-indicator status-due-soon">临近</span>`;
      else if(st==='overdue')stHTML=`<span class="status-indicator status-overdue">过期</span>`;
      else if(st==='completed')stHTML=`<span class="status-indicator status-completed">完成</span>`;
      const tags=(t.tagIds||[]).map(tid=>tagById(tid)).filter(Boolean).map(tg=>`<span class="tag-badge" style="background:${tagBg(tg.color)};border-color:${tagBorder(tg.color)};color:${tg.color};">${esc(tg.name)}</span>`).join('');
      const pctFill=t.progress||0;
      return`<div class="card task-card${cls}" onclick="switchView('tasks');setTimeout(()=>document.getElementById('taskSearch').value='${esc(t.title).replace(/'/g,"\\'")}';document.getElementById('taskSearch').dispatchEvent(new Event('input'));,200);" tabindex="0" style="min-height:140px;">
        <div class="task-card-header"><span class="task-priority-dot ${t.priority}"></span><span class="task-title-text">${esc(t.title)}</span>${stHTML}</div>
        ${tags?`<div class="task-tags">${tags}</div>`:''}
        <div class="task-card-footer"><span class="task-due-row"><i class="ti ti-calendar" aria-hidden="true"></i> ${fmtDate(t.dueDate)}</span><span class="progress-pct">${pctFill}%</span></div>
      </div>`;
    }).join('');
    // Adjust grid for 5 items — 3 + 2 layout
    grid.style.gridTemplateColumns='repeat(3,1fr)';
    if(window.innerWidth<1025)grid.style.gridTemplateColumns='repeat(2,1fr)';
    if(window.innerWidth<769)grid.style.gridTemplateColumns='1fr';
  }

  // ============ RENDER ALL ============
  function renderAll(){
    renderHeaderDate();renderStats();
    const activeView=document.querySelector('.view.active')?.id||'view-dashboard';
    if(activeView==='view-dashboard'){renderSpotlight();renderCharts();renderRecentTasks();}
    else if(activeView==='view-plans')renderPlans();
    else if(activeView==='view-tags')renderTags();
    else if(activeView==='view-tasks')renderTasks();
  }

  // ============ OVERDUE RESOLUTION ============
  window.resolveOverdue=function(taskId,action){
    const t=S.tasks.find(x=>x.id===taskId);if(!t)return;const now=new Date().toISOString();
    if(action==='reschedule'){openModal('task',taskId);setTimeout(()=>document.getElementById('ft-due').focus(),200);}
    else if(action==='complete'){
      const note=prompt('添加完成备注（可选）：');if(note===null)return;
      t.status='completed';t.progress=100;t.updatedAt=now;t.resolvedAt=now;t.reflectionNote=note||'';
      ensureHistory();S.weeklyHistory[todayStr()].completed++;
      saveState();renderAll();toast('任务已标记完成','success');
    }else if(action==='archive'){
      if(!confirm('确定归档此过期任务吗？'))return;
      t.status='archived';t.updatedAt=now;t.resolvedAt=now;
      saveState();renderAll();toast('任务已归档','info');
    }
  };

  // ============ EXPORT ============
  window.exportData=function(){
    const blob=new Blob([JSON.stringify(S,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='studyflow-backup-'+todayStr()+'.json';
    document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);toast('数据已导出','success');
  };

  // ============ EVENT LISTENERS ============
  document.getElementById('taskSearch').addEventListener('input',()=>renderTasks());
  document.getElementById('filterGroup').addEventListener('click',function(e){const c=e.target.closest('.chip');if(!c)return;this.querySelectorAll('.chip').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-checked','false');});c.classList.add('active');c.setAttribute('aria-checked','true');renderTasks();});
  document.getElementById('taskSort').addEventListener('change',()=>renderTasks());
  document.getElementById('taskTagFilter').addEventListener('change',()=>renderTasks());
  document.getElementById('taskPlanFilter').addEventListener('change',()=>renderTasks());

  // ============ INIT ============
  renderHeaderDate();renderAll();
  // Re-render on resize for responsive grid adjustments
  let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(renderAll,150);});

  console.log('%c StudyFlow %c v2.0 ','background:#2d2d2d;color:#f5f3ef;padding:4px 8px;border-radius:4px 0 0 4px;font-weight:700;','background:#5b8c5a;color:#fff;padding:4px 8px;border-radius:0 4px 4px 0;');
  console.log('%c学习规划 · 多标签体系 · 计划管理 · 过期预警','color:#6b6b6b;');
})();

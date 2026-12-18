(function(){
      /* ===== Supabase: đăng nhập thật + dữ liệu chung ===== */
      var SUPABASE_URL='https://lmcqcdpzgbdxntwodjed.supabase.co';
      var SUPABASE_KEY='sb_publishable_Hvwz9IQza278-z6j1NAxnQ_Qo1yEkuD';
      var TECH_PWD='FcElearning@2026';
      var LESSON_ID='bai-3-4-van-hoa-phuc-vu';
      var LESSON_XP=10; /* +10 XP mỗi bài hoàn hảo — dùng tích luỹ để thăng cấp */
      var SURVEY_ID='khao-sat-module-01';
      var SURVEY2_ID='khao-sat-chang-2';
      var SURVEY3_THU_NGAN_ID='khao-sat-chang-3-thu-ngan';
      var SURVEY3_TU_VAN_ID='khao-sat-chang-3-tu-van';
      var SURVEY3_THUONG_CHUNG_ID='khao-sat-chang-3-thuong-chung';
      var SURVEY5_ID='khao-sat-chang-5';
      var SURVEY_XP=10;
      var module1Done=false;
      var myQuizAttempts=[];
      var sb=null,currentUser=null,userRole='staff',myProfile=null;
      /* v65 (16/12): ghi nhan link recovery NGAY khi tai trang, truoc khi
         supabase-js xu ly va xoa hash khoi URL — khong la form dat mat khau
         moi khong bao gio hien (Kem bao bam link trong mail khong ra form). */
      var _initHash=(window.location.hash||'');
      var IS_RECOVERY=_initHash.indexOf('type=recovery')!==-1;
      var RECOVERY_EXPIRED=_initHash.indexOf('error=')!==-1||_initHash.indexOf('error_code=')!==-1;
      function fmt(n){return Number(n||0).toLocaleString('vi-VN')}
      function initials(name){if(!name)return'?';var p=String(name).trim().split(/\s+/);if(p.length>1){return (p[p.length-2].charAt(0)+p[p.length-1].charAt(0)).toUpperCase()}return p[0].substring(0,2).toUpperCase()}
      function escapeHtml(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
      function dotAvatar(url,name){return url?'<img src="'+escapeHtml(url)+'" alt="">':escapeHtml(initials(name))}
      function dbErrorToast(){showToast('Không kết nối được máy chủ, vui lòng thử lại sau.')}
      function authMsg(err){
        var m=(err&&err.message)||'';
        if(m.indexOf('Invalid login credentials')>-1)return 'Email hoặc mật khẩu chưa đúng, vui lòng thử lại.';
        if(m.indexOf('User already registered')>-1||m.indexOf('already been registered')>-1)return 'Email này đã được đăng ký, hãy đăng nhập.';
        if(m.indexOf('Email not confirmed')>-1)return 'Vui lòng kiểm tra email để xác nhận tài khoản.';
        if(m.indexOf('Password should be')>-1)return 'Mật khẩu cần ít nhất 6 ký tự.';
        if(m.indexOf('Unable to validate email')>-1||m.indexOf('Invalid email')>-1)return 'Địa chỉ email chưa hợp lệ.';
        return 'Có lỗi xảy ra, vui lòng thử lại.'+(m?' Chi tiết kỹ thuật: '+m:'');
      }
      function setAuthError(t){var el=document.getElementById('authError');if(el){el.classList.remove('ok');el.textContent=t||''}}
      function showNewPassForm(){
        document.body.classList.add('locked');
        var tabs=document.querySelectorAll('[data-authmode]');tabs.forEach(function(x){x.style.display='none'});
        var lf=document.getElementById('loginForm');if(lf)lf.hidden=true;
        var sf=document.getElementById('signupForm');if(sf)sf.hidden=true;
        var rf=document.getElementById('resetForm');if(rf)rf.hidden=true;
        var nf=document.getElementById('newPassForm');if(nf)nf.hidden=false;
        setAuthError('');
      }
      /* v65 (16/12, Kem chot): doi mat khau xong bao thanh cong roi quay ve
         man dang nhap, nhan su dang nhap bang mat khau moi vua tao. */
      function showLoginAfterReset(email){
        document.body.classList.add('locked');
        var tabs=document.querySelectorAll('[data-authmode]');tabs.forEach(function(x){x.style.display='';x.classList.toggle('active',x.getAttribute('data-authmode')==='login')});
        var nf=document.getElementById('newPassForm');if(nf)nf.hidden=true;
        var rf=document.getElementById('resetForm');if(rf)rf.hidden=true;
        var sf=document.getElementById('signupForm');if(sf)sf.hidden=true;
        var lf=document.getElementById('loginForm');if(lf)lf.hidden=false;
        var em=document.getElementById('loginEmail');if(em&&email)em.value=email;
        var w=document.getElementById('loginPassWrap');if(w)w.hidden=false;
        var hint=document.getElementById('loginHint');if(hint)hint.textContent='Đăng nhập bằng mật khẩu mới bạn vừa tạo nhé.';
        var btn=document.getElementById('loginBtn');if(btn)btn.textContent='Đăng nhập';
        var ae=document.getElementById('authError');if(ae){ae.textContent='Đổi mật khẩu thành công!';ae.classList.add('ok')}
        var pw=document.getElementById('loginPassword');if(pw){pw.value='';pw.focus()}
      }
      function unlockApp(){document.body.classList.remove('locked')}
      function lockApp(){document.body.classList.add('locked');currentUser=null;userRole='staff';setAdminNavVisible(false);setDashNavVisible(false)}
      async function fetchMyProfile(){
        var fields=[
          'full_name,role,department,employee_code,position,start_date,avatar_url,is_approved,is_rejected',
          'full_name,role,department,employee_code,is_approved',
          'full_name,role,department,employee_code'
        ];
        for(var i=0;i<fields.length;i++){
          try{
            var r=await sb.from('profiles').select(fields[i]).eq('id',currentUser.id).single();
            if(r.error)throw r.error;
            return r.data||null;
          }catch(e){/* thử tầng tiếp theo */}
        }
        return null;
      }
      function canModerate(){return userRole==='admin'||userRole==='manager'}
      /* Quyền bổ sung theo Bảng phân quyền (SQL v11) — chỉ có sau khi Kem chạy SQL
         và cấp quyền trên web; chưa chạy SQL thì myPerms=null, mọi quyền bổ sung = không có. */
      function hasCrossBlock(){return userRole==='admin'||(myPerms&&myPerms.can_cross_block===true)}
      async function loadMyPerms(){
        myPerms=null;
        if(!currentUser)return;
        try{
          var r=await sb.from('role_permissions').select('user_id,role_label,scope,can_view_progress,can_view_details,can_cross_block').eq('user_id',currentUser.id).maybeSingle();
          if(!r.error&&r.data)myPerms=r.data;
        }catch(e){/* bảng role_permissions chưa có (chưa chạy SQL v11) → không có quyền bổ sung */}
      }
      function applyProfileToUI(profile){
        myProfile=profile||null;
        var metaName=currentUser.user_metadata&&currentUser.user_metadata.full_name;
        var name=(profile&&profile.full_name)||metaName||currentUser.email||'Học viên';
        var first=String(name).trim().split(/\s+/).pop();
        var avEl=document.getElementById('userAvatar');
        if(profile&&profile.avatar_url){avEl.innerHTML='<img src="'+escapeHtml(profile.avatar_url)+'" alt="Ảnh đại diện của '+escapeHtml(name)+'">'}
        else{avEl.textContent=initials(name)}
        var tp=document.getElementById('topAvatar');if(tp)tp.innerHTML=dotAvatar(profile&&profile.avatar_url,name);
        var amn=document.getElementById('avatarMenuName');if(amn)amn.textContent=name;var ame=document.getElementById('avatarMenuEmail');if(ame)ame.textContent=currentUser.email||'';
        document.getElementById('userName').innerHTML=escapeHtml(name)+(currentUser.email?' <span class="u-email">('+escapeHtml(currentUser.email)+')</span>':'');
        document.getElementById('greetingName').textContent='Xin chào, '+first+'!';
        var rg=document.getElementById('reminderGreeting');if(rg)rg.textContent=first+' ơi, mình hoàn thành bài đúng hạn để giữ chuỗi học nhé!';
        var dt=document.getElementById('demoTag');if(dt)dt.style.display='none';
        var roleEl=document.getElementById('userRole');
        if(profile&&profile.role==='admin'){userRole='admin';roleEl.textContent='Quản trị viên';setAdminNavVisible(true)}
        else if(profile&&profile.role==='manager'){userRole='manager';roleEl.textContent='Quản lý';setAdminNavVisible(false)}
        else{userRole='staff';roleEl.textContent=(profile&&profile.position)||'Nhân sự FASTCARE';setAdminNavVisible(!!(myPerms&&myPerms.can_view_progress))}
        setDashNavVisible(userRole==='admin'||(myPerms&&myPerms.can_view_progress));
        var ps=document.getElementById('permSection');if(ps)ps.hidden=!(profile&&profile.role==='admin');
        var ds=document.getElementById('dirSection');if(ds)ds.hidden=!(profile&&profile.role==='admin');
        var cs=document.getElementById('createSection');if(cs)cs.hidden=!(profile&&profile.role==='admin');
        var p=profile||{};
        document.getElementById('userCode').textContent=p.employee_code||'—';
        document.getElementById('userPosition').textContent=p.position||'—';
        document.getElementById('userDept').textContent=p.department||'—';
        var sd=p.start_date?String(p.start_date).slice(0,10).split('-'):null;
        document.getElementById('userStart').textContent=sd?(sd[2]+'/'+sd[1]+'/'+sd[0]):'—';
        renderDevHub();
        renderCommonLessons();
      }
      async function refreshMyStats(){
        if(!currentUser)return;
        try{
          var lp=await sb.from('lesson_progress').select('lesson_id,completed,xp_earned,updated_at').eq('user_id',currentUser.id);
          if(lp.error)throw lp.error;
          var qa=await sb.from('quiz_attempts').select('lesson_id,score,total,xp_earned,created_at,answers').eq('user_id',currentUser.id);
          if(qa.error)throw qa.error;
          var aa=await sb.from('announcement_attempts').select('xp_earned,updated_at').eq('user_id',currentUser.id);
          var rows=lp.data||[],atts=qa.data||[],annAtts=(aa&&!aa.error)?(aa.data||[]):[];
          myQuizAttempts=atts;
          var totalXp=0,completed=0,weekXp=0;
          var weekAgo=Date.now()-7*24*3600*1000;
          rows.forEach(function(r){totalXp+=r.xp_earned||0;if(r.completed)completed++;if(r.updated_at&&new Date(r.updated_at).getTime()>weekAgo)weekXp+=r.xp_earned||0});
          atts.forEach(function(a){totalXp+=a.xp_earned||0;if(a.created_at&&new Date(a.created_at).getTime()>weekAgo)weekXp+=a.xp_earned||0});
          annAtts.forEach(function(a){totalXp+=a.xp_earned||0;if(a.updated_at&&new Date(a.updated_at).getTime()>weekAgo)weekXp+=a.xp_earned||0});
          document.getElementById('xpTotal').textContent=fmt(totalXp);
          document.getElementById('xpDelta').textContent='+'+fmt(weekXp)+' tuần này';
          document.getElementById('completedTotal').textContent=completed+'/12';
          document.getElementById('progressNote').textContent='Dữ liệu mới nhất';
          var qT=0,qS=0;atts.forEach(function(a){qT+=a.total||0;qS+=a.score||0});
          var qAvg=document.getElementById('quizAvg'),qNote=document.getElementById('quizAvgNote');
          if(qAvg)qAvg.textContent=atts.length&&qT?Math.round(qS/qT*100)+'%':'—';
          if(qNote)qNote.textContent=atts.length?atts.length+' lượt làm bài':'Chưa có dữ liệu';
          var done=bestScoreFor(LESSON_ID)>=PASS_SCORE; /* Chang 4: chi tinh xong khi quiz dat tu 8/10 */
          if(done&&!lessonCompleted)completeCurrentLesson();
          rows.forEach(function(r){if(r.lesson_id==='phuc-loi'&&r.completed)c3Viewed=true});
          rows.forEach(function(r){if(r.completed){if(r.lesson_id==='chinh-sach-ky-thuat')ch3Subs[r.lesson_id]=true;if(r.lesson_id==='van-hoa-4c-noi-bo')officeC3Viewed=true;if(r.lesson_id==='muoi-hai-khong')officeC4Viewed=true;if(r.lesson_id.indexOf('laptop-bai-')===0)laptopViewed[r.lesson_id]=true;}});
          /* Thu ngan / Tu van: 'hoan thanh' = DA NOP BAI (giong Chang 1/2/5), khong tinh viec chi xem deck. Cac dong lesson_progress cu (xem deck truoc khi co quiz, 14-16/11) khong duoc tinh. */
          atts.forEach(function(a){if(a.lesson_id===SURVEY3_THU_NGAN_ID&&a.score>=PASS_SCORE)ch3Subs['chinh-sach-thu-ngan']=true;if(a.lesson_id===SURVEY3_TU_VAN_ID&&a.score>=PASS_SCORE)ch3Subs['chinh-sach-tu-van']=true;if(a.lesson_id===SURVEY3_THUONG_CHUNG_ID&&a.score>=PASS_SCORE)ch3Subs['thuong-phan-hoi-cam']=true;});
          atts.forEach(function(a){if(a.lesson_id===SURVEY_ID&&a.score>=PASS_SCORE)markModule1Done()});
          syncQuizButton(SURVEY_ID,'submitSurvey');
          syncQuizButton(SURVEY2_ID,'submitSurvey2');syncQuizButton(SURVEY2_ID,'submitSurvey2Office');
          syncQuizButton(SURVEY3_THU_NGAN_ID,'submitSurvey3ThuNgan');
          syncQuizButton(SURVEY3_TU_VAN_ID,'submitSurvey3TuVan');
          syncQuizButton(SURVEY3_THUONG_CHUNG_ID,'submitSurvey3ThuongChung');
          syncQuizButton(SURVEY5_ID,'submitSurvey5');
          syncQuizButton(LAPTOP_QUIZ_ID,'submitLaptopQuiz');
          var _bq=document.getElementById('submitQuiz');
          if(_bq){
            if(bestPassScoreFor(LESSON_ID,10)>0){_bq.style.display='none';var _ca=document.getElementById('completionActions');if(_ca)_ca.classList.add('show');}
            else if(hasAttemptFor(LESSON_ID)){_bq.style.display='';_bq.textContent=isQuizLocked(LESSON_ID)?'Xem lại bài học →':'Nộp lại bài kiểm tra';}
          }
          if(!done){var _cp=document.getElementById('currentProgress');if(_cp)_cp.style.width='0%'}
          myXp=totalXp;
          var _g4=false;atts.forEach(function(a){if(a.lesson_id==='mini-game-vuot-ai-4c'&&a.score>=PASS_SCORE)_g4=true});game4cDone=_g4;
          renderDevHub();
          renderCommonLessons();
          renderReminders();
          if(devScreen==='career'&&devCareerPath)renderDevCareer();
        }catch(e){/* giữ số liệu hiện tại, không crash */}
      }
      async function saveLessonProgress(){
        if(!currentUser)return false;
        try{
          var r=await sb.from('lesson_progress').upsert({user_id:currentUser.id,lesson_id:LESSON_ID,completed:true,xp_earned:0},{onConflict:'user_id,lesson_id'}); /* XP lấy từ quiz_attempts (delta), không đếm trùng */
          if(r.error)throw r.error;
          return true;
        }catch(e){dbErrorToast();return false}
      }
      async function recordQuizAttempt(score,total,answers){
        if(!currentUser)return 0;
        var delta=xpDeltaFor(LESSON_ID,score);
        try{
          var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:LESSON_ID,score:score,total:total,xp_earned:delta,answers:answers||null});
          if(r.error)throw r.error;
        }catch(e){dbErrorToast()}
        return delta;
      }
      function emptyRankHTML(){return '<p class="muted-center">Chưa có dữ liệu — hãy là người đầu tiên học!</p>'}
      /* Kem 22/11: BXH cá nhân — QTV thấy toàn bộ; các tài khoản khác chỉ thấy Top 20 (tránh spoil hết, dễ tiêu cực). BXH đơn vị (12 chi nhánh) giữ nguyên. Trả về {shown, myRankIdx, myRow, sliced}: myRankIdx là hạng thật trong danh sách đầy đủ, để hiện "Hạng của bạn" khi người xem nằm ngoài Top 20. */
      function rankingVisibleRows(rows, scope, role, userId){
        var out={shown:rows,myRankIdx:-1,myRow:null,sliced:false};
        if(scope!=='individual'||role==='admin'||rows.length<=20)return out;
        for(var i=0;i<rows.length;i++){if(rows[i].user_id===userId){out.myRankIdx=i;out.myRow=rows[i];break}}
        out.shown=rows.slice(0,20);out.sliced=true;
        return out;
      }
      async function renderRanking(scope){
        var podium=document.getElementById('rankPodium'),table=document.getElementById('rankTable');
        if(!podium||!table)return;
        podium.innerHTML='<p class="muted-center">Đang tải bảng xếp hạng…</p>';table.innerHTML='';
        try{
          var res=await sb.rpc(scope==='unit'?'get_unit_leaderboard':'get_leaderboard');
          if(res.error)throw res.error;
          var rows=res.data||[];
          if(!rows.length){podium.innerHTML=emptyRankHTML();return}
          var vis=rankingVisibleRows(rows,scope,userRole,currentUser&&currentUser.id);
          rows=vis.shown;
          var top=rows.slice(0,3),rest=rows.slice(3);
          podium.innerHTML=[1,0,2].map(function(i){
            var it=top[i];if(!it)return '';
            var cls=i===0?' first':'';
            if(scope==='unit'){
              return '<div class="podium-card'+cls+'"><div class="medal">'+(i+1)+'</div><strong>'+escapeHtml(it.department||'Chưa rõ')+'</strong><span>'+(it.member_count||0)+' thành viên</span><b>'+fmt(it.total_xp)+' XP</b></div>';
            }
            var you=currentUser&&it.user_id===currentUser.id?' · Bạn':'';
            return '<div class="podium-card'+cls+'"><div class="medal">'+(i+1)+'</div><strong>'+escapeHtml(it.full_name||'Học viên')+you+'</strong><span>'+escapeHtml(it.department||'FASTCARE')+'</span><b>'+fmt(it.total_xp)+' XP</b></div>';
          }).join('');
          var head=scope==='unit'?['Đơn vị','Loại hình','Tổng XP']:['Nhân sự','Đơn vị','Điểm'];
          var body=rest.map(function(it,idx){
            var rank=String(idx+4).padStart(2,'0');
            if(scope==='unit'){
              return '<div class="rank-row"><b>'+rank+'</b><div class="person"><div class="person-dot">'+escapeHtml(initials(it.department))+'</div><div><strong>'+escapeHtml(it.department||'Chưa rõ')+'</strong><span>'+(it.member_count||0)+' thành viên</span></div></div><span class="dept">Đơn vị</span><span class="xp">'+fmt(it.total_xp)+' XP</span></div>';
            }
            var you2=currentUser&&it.user_id===currentUser.id?' · Bạn':'';
            return '<div class="rank-row"><b>'+rank+'</b><div class="person"><div class="person-dot">'+dotAvatar(it.avatar_url,it.full_name)+'</div><div><strong>'+escapeHtml(it.full_name||'Học viên')+you2+'</strong><span>'+escapeHtml(it.department||'FASTCARE')+'</span></div></div><span class="dept">'+escapeHtml(it.department||'—')+'</span><span class="xp">'+fmt(it.total_xp)+'</span></div>';
          }).join('');
          table.innerHTML='<div class="rank-row rank-head"><span>Hạng</span><span>'+head[0]+'</span><span class="dept">'+head[1]+'</span><span class="xp">'+head[2]+'</span></div>'+body;
          if(vis.sliced){
            var _note='<p class="muted-center" style="margin-top:12px">Đang hiển thị Top 20 — Quản trị viên xem được toàn bộ bảng xếp hạng.</p>';
            if(vis.myRankIdx>=20&&vis.myRow){_note+='<p class="muted-center">Hạng của bạn: '+(vis.myRankIdx+1)+' · '+fmt(vis.myRow.total_xp)+' XP</p>'}
            table.innerHTML+=_note;
          }
          table.setAttribute('aria-label',scope==='unit'?'Bảng xếp hạng đơn vị theo tổng XP':'Bảng xếp hạng cá nhân theo điểm XP');
        }catch(e){podium.innerHTML=emptyRankHTML()}
      }
      var createWired=false,impRows=[],impRunning=false;
      function tmpClient(){return window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})}
      async function createAccountOne(row){
        var tc=tmpClient();
        var r=await tc.auth.signUp({email:row.email,password:TECH_PWD,options:{data:{full_name:row.name}}});
        if(r.error)throw r.error;
        var user=r.data&&r.data.user;
        if(!user||!user.id)throw new Error('Không tạo được tài khoản, thử lại sau.');
        if(user.identities&&user.identities.length===0){try{await tc.auth.signOut()}catch(e){}return{existed:true}}
        var unconfirmed=!user.email_confirmed_at&&!(r.data&&r.data.session);
        var upd={full_name:row.name,is_approved:true,is_rejected:false};
        if(row.unit)upd.department=row.unit;
        if(row.position)upd.position=row.position;
        if(row.code)upd.employee_code=row.code;
        if(row.start)upd.start_date=row.start;
        var u=await sb.from('profiles').update(upd).eq('id',user.id);
        try{await tc.auth.signOut()}catch(e){}
        if(u.error)throw new Error('Đã tạo tài khoản nhưng chưa lưu được hồ sơ ('+u.error.message+')');
        return{unconfirmed:unconfirmed};
      }
      function stripVn(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0111/g,'d').replace(/\u0110/g,'D').toLowerCase().trim()}
      function parseDateCell(v){
        if(v===null||v===undefined||v==='')return'';
        if(v instanceof Date){if(isNaN(v.getTime()))return null;return v.getFullYear()+'-'+String(v.getMonth()+1).padStart(2,'0')+'-'+String(v.getDate()).padStart(2,'0')}
        var str=String(v).trim();
        var m=str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
        m=str.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[1]+'-'+m[2]+'-'+m[3];
        return null;
      }
      function wireCreateSection(){
        if(createWired)return;
        if(!document.getElementById('createForm'))return;
        createWired=true;
        var dl=document.getElementById('unitList');var pf=document.getElementById('pfDept');
        if(dl&&pf){dl.innerHTML='';Array.prototype.forEach.call(pf.options,function(o){if(o.value){var op=document.createElement('option');op.value=o.value;dl.appendChild(op)}})}
        document.getElementById('createForm').addEventListener('submit',async function(e){
          e.preventDefault();
          var msg=document.getElementById('crMsg');var btn=document.getElementById('crBtn');
          var row={name:document.getElementById('crName').value.trim(),email:document.getElementById('crEmail').value.trim().toLowerCase(),unit:document.getElementById('crUnit').value.trim(),position:document.getElementById('crPosition').value.trim(),code:document.getElementById('crCode').value.trim(),start:document.getElementById('crStart').value||''};
          msg.textContent='';btn.disabled=true;btn.textContent='Đang tạo…';
          try{
            var ex=await sb.from('profiles').select('id').eq('email',row.email).maybeSingle();
            if(ex.data){msg.textContent='Email này đã có tài khoản trên web rồi.';msg.style.color='#dc2626'}
            else{
              var res=await createAccountOne(row);
              if(res.existed){msg.textContent='Email này đã có tài khoản trên web rồi.';msg.style.color='#dc2626'}
              else{
                msg.textContent='Đã tạo tài khoản cho '+row.name+' ('+row.email+'). Nhân sự mở web và nhập email này là vào học được ngay.'+(res.unconfirmed?' Lưu ý: tài khoản chưa được xác nhận email — nếu nhân sự không vào được, báo Luke kiểm tra cài đặt Confirm email trong Supabase.':'');
                msg.style.color='#15803d';
                document.getElementById('createForm').reset();
                renderAdmin();
              }
            }
          }catch(err){msg.textContent=authMsg(err);msg.style.color='#dc2626'}
          btn.disabled=false;btn.textContent='Tạo tài khoản';
        });
        document.getElementById('impFile').addEventListener('change',function(){handleImportFile(this.files&&this.files[0])});
      }
      async function handleImportFile(file){
        var box=document.getElementById('impPreview');impRows=[];
        if(!file)return;
        if(!window.XLSX){box.innerHTML='<p class="st-err-t">Chưa tải được thư viện đọc Excel — kiểm tra mạng rồi tải lại trang.</p>';return}
        box.innerHTML='<p class="muted-center">Đang đọc file…</p>';
        try{
          var buf=await file.arrayBuffer();
          var wb=XLSX.read(buf,{type:'array',cellDates:true});
          var ws=wb.Sheets[wb.SheetNames[0]];
          var arr=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:''});
          if(!arr.length)throw new Error('File trống.');
          var head=arr[0].map(stripVn);
          function col(){for(var i=0;i<head.length;i++){for(var j=0;j<arguments.length;j++){if(head[i].indexOf(arguments[j])>-1)return i}}return -1}
          var ci={name:col('ho va ten','ho ten'),email:col('email','e-mail','mail'),unit:col('phong ban','don vi','chi nhanh'),position:col('vi tri','chuc vu','chuc danh'),code:col('ma ns','ma nhan su','ma nv'),start:col('ngay vao')};
          if(ci.name<0||ci.email<0){box.innerHTML='<p class="st-err-t">Không tìm thấy cột "Họ và tên" hoặc "Email" trong file. Kiểm tra lại hàng tiêu đề của file nhé.</p>';return}
          var existing={};
          var pr=await sb.from('profiles').select('email');
          if(!pr.error&&pr.data)pr.data.forEach(function(x){if(x.email)existing[x.email.toLowerCase()]=1});
          var seen={};
          for(var r=1;r<arr.length;r++){
            var rowArr=arr[r];if(!rowArr)continue;
            var name=String(rowArr[ci.name]||'').trim();
            var email=String(rowArr[ci.email]||'').trim().toLowerCase();
            if(!name&&!email)continue;
            var start=ci.start>-1?parseDateCell(rowArr[ci.start]):'';
            var row={name:name,email:email,unit:ci.unit>-1?String(rowArr[ci.unit]||'').trim():'',position:ci.position>-1?String(rowArr[ci.position]||'').trim():'',code:ci.code>-1?String(rowArr[ci.code]||'').trim():'',start:start,status:'ok',msg:''};
            if(!row.name){row.status='err';row.msg='Thiếu họ tên'}
            else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)){row.status='err';row.msg='Email không hợp lệ'}
            else if(start===null){row.status='err';row.msg='Ngày vào không đúng định dạng (dd/mm/yyyy)'}
            else if(seen[row.email]){row.status='dup';row.msg='Trùng email trong file'}
            else if(existing[row.email]){row.status='dup';row.msg='Đã có tài khoản trên web'}
            seen[row.email]=1;
            impRows.push(row);
          }
          renderImpPreview();
        }catch(err){box.innerHTML='<p class="st-err-t">Không đọc được file: '+escapeHtml(err.message||String(err))+'</p>'}
      }
      function renderImpPreview(){
        var box=document.getElementById('impPreview');
        if(!impRows.length){box.innerHTML='<p class="muted-center">Không có dòng dữ liệu nào trong file.</p>';return}
        var ok=impRows.filter(function(x){return x.status==='ok'}).length;
        var fmtD=function(iso){if(!iso)return'—';var pt=iso.split('-');return pt[2]+'/'+pt[1]+'/'+pt[0]};
        var html='<div style="overflow:auto"><table class="imp-table"><thead><tr><th>#</th><th>Họ và tên</th><th>Email</th><th>Đơn vị</th><th>Vị trí</th><th>Mã NS</th><th>Ngày vào</th><th>Trạng thái</th></tr></thead><tbody>';
        impRows.forEach(function(x,i){
          html+='<tr><td>'+(i+1)+'</td><td>'+escapeHtml(x.name||'—')+'</td><td>'+escapeHtml(x.email||'—')+'</td><td>'+escapeHtml(x.unit||'—')+'</td><td>'+escapeHtml(x.position||'—')+'</td><td>'+escapeHtml(x.code||'—')+'</td><td>'+fmtD(x.start)+'</td><td id="impSt'+i+'">'+(x.status==='ok'?'<span class="st-ok-t">Hợp lệ</span>':'<span class="st-err-t">'+escapeHtml(x.msg)+'</span>')+'</td></tr>';
        });
        html+='</tbody></table></div><div class="imp-actions"><button class="primary" type="button" id="impRun"'+(ok?'':' disabled')+'>Tạo '+ok+' tài khoản hợp lệ</button><span id="impProgress" style="font-size:13px;color:var(--muted)"></span></div>';
        box.innerHTML=html;
        document.getElementById('impRun').addEventListener('click',runImport);
      }
      async function runImport(){
        if(impRunning)return;impRunning=true;
        var btn=document.getElementById('impRun');if(btn)btn.disabled=true;
        var prog=document.getElementById('impProgress');
        var targets=[];impRows.forEach(function(x,i){if(x.status==='ok')targets.push({x:x,i:i})});
        var done=0,okCount=0;
        for(var k=0;k<targets.length;k++){
          var t=targets[k];var cell=document.getElementById('impSt'+t.i);
          if(cell)cell.innerHTML='<span>Đang tạo…</span>';
          try{
            var res=await createAccountOne(t.x);
            if(res.existed){if(cell)cell.innerHTML='<span class="st-err-t">Đã có tài khoản — bỏ qua</span>'}
            else{okCount++;if(cell)cell.innerHTML='<span class="st-ok-t">✓ Đã tạo</span>'+(res.unconfirmed?'<span class="st-err-t"> (chưa xác nhận email)</span>':'')}
          }catch(err){if(cell)cell.innerHTML='<span class="st-err-t">✗ '+escapeHtml(authMsg(err))+'</span>'}
          done++;if(prog)prog.textContent='Đã xử lý '+done+'/'+targets.length+' — tạo thành công '+okCount;
        }
        if(prog)prog.textContent='Hoàn tất: tạo thành công '+okCount+'/'+targets.length+' tài khoản. Nhân sự dùng email đã cấp để vào học ngay.';
        impRunning=false;
        renderAdmin();
      }
      var adminRows=[];
      async function renderAdmin(){
        var box=document.getElementById('adminTable');
        if(!box)return;
        box.innerHTML='<p class="muted-center">Đang tải danh sách…</p>';
        try{
          var res=await sb.rpc('get_leaderboard');
          if(res.error)throw res.error;
          adminRows=res.data||[];
          renderAdminRows();
        }catch(e){box.innerHTML='<p class="muted-center">Chưa tải được danh sách học viên.</p>'}
      }
      function renderAdminRows(){
        var box=document.getElementById('adminTable');
        if(!box)return;
        if(!adminRows.length){box.innerHTML=emptyRankHTML();return}
        var page=pagerSlice(adminRows,'admin');
        var off=(pagerState.admin.page-1)*pagerState.admin.size;
        box.innerHTML='<div class="rank-row rank-head"><span>#</span><span>Học viên</span><span class="dept">Đơn vị</span><span class="xp">Tổng XP</span></div>'+page.map(function(it,idx){
          return '<div class="rank-row"><b>'+(off+idx+1)+'</b><div class="person"><div class="person-dot">'+dotAvatar(it.avatar_url,it.full_name)+'</div><div><strong>'+escapeHtml(it.full_name||'Học viên')+'</strong><span>'+escapeHtml(it.department||'FASTCARE')+'</span></div></div><span class="dept">'+escapeHtml(it.department||'—')+'</span><span class="xp">'+fmt(it.total_xp)+'</span></div>';
        }).join('')+pagerHTML('admin',adminRows.length);
      }
      var pendingTimer=null;
      function showPending(){
        document.getElementById('pendingOverlay').classList.add('open');
        startPendingWatch();
      }
      function hidePending(){
        document.getElementById('pendingOverlay').classList.remove('open');
        stopPendingWatch();
      }
      function showRejected(){document.getElementById('rejectedOverlay').classList.add('open')}
      function hideRejected(){document.getElementById('rejectedOverlay').classList.remove('open')}
      function stopPendingWatch(){if(pendingTimer){clearInterval(pendingTimer);pendingTimer=null}}
      function startPendingWatch(){
        stopPendingWatch();
        pendingTimer=setInterval(async function(){
          if(!currentUser)return;
          var p=await fetchMyProfile();
          if(p&&(p.is_approved===true||p.role==='admin')){
            hidePending();
            applyProfileToUI(p);
            refreshMyStats();renderRanking('individual');
            if(canModerate()){renderAdmin();renderPendingApprovals()}
            showToast('Tài khoản đã được duyệt, chào mừng bạn!');
          }
        },30000);
      }
      async function renderPendingApprovals(){
        var box=document.getElementById('pendingApprovals');
        var badge=document.getElementById('adminBadge');
        if(!box)return 0;
        try{
          var res=await sb.from('profiles').select('id,full_name,email,department,created_at').eq('is_approved',false).eq('is_rejected',false).order('created_at',{ascending:true});
          if(res.error){res=await sb.from('profiles').select('id,full_name,email,department,created_at').eq('is_approved',false).order('created_at',{ascending:true})}
          if(res.error)throw res.error;
          var rows=res.data||[];
          if(badge){badge.textContent=rows.length;badge.style.display=rows.length?'':'none'}
          renderRejectedList();
          if(!rows.length){box.innerHTML='';return 0}
          box.innerHTML='<div class="leaderboard"><div class="rank-row rank-head"><span>⏳</span><span>Tài khoản chờ duyệt ('+rows.length+')</span><span class="dept">Ngày đăng ký</span><span class="xp"></span></div>'+
            rows.map(function(it){
              var d=it.created_at?new Date(it.created_at).toLocaleDateString('vi-VN'):'—';
              return '<div class="rank-row"><b>•</b><div class="person"><div class="person-dot">'+dotAvatar(null,it.full_name)+'</div><div><strong>'+escapeHtml(it.full_name||'Học viên')+'</strong><span>'+escapeHtml(it.email||'')+(it.department?' · '+escapeHtml(it.department):'')+'</span></div></div><span class="dept">'+d+'</span><span class="xp row-actions"><button class="approve-btn" data-approve="'+it.id+'">Duyệt</button> <button class="reject-btn" data-reject="'+it.id+'">Từ chối</button></span></div>';
            }).join('')+'</div>';
          box.querySelectorAll('[data-approve]').forEach(function(b){
            b.addEventListener('click',function(){approveUser(b.getAttribute('data-approve'),b)});
          });
          box.querySelectorAll('[data-reject]').forEach(function(b){
            b.addEventListener('click',function(){rejectUser(b.getAttribute('data-reject'),b)});
          });
          return rows.length;
        }catch(e){box.innerHTML='';if(badge)badge.style.display='none';return 0}
      }
      async function rejectUser(id,btn){
        if(!confirm('Từ chối tài khoản này? Người này sẽ không vào được hệ thống. Bạn vẫn mở lại được trong danh sách đã từ chối bên dưới.'))return;
        if(btn)btn.disabled=true;
        try{
          var r=await sb.from('profiles').update({is_rejected:true}).eq('id',id);
          if(r.error)throw r.error;
          showToast('Đã từ chối tài khoản');
          renderPendingApprovals();renderAdmin();
          if(userRole==='admin'){renderPermissions();renderDirectory()}
        }catch(e){showToast('Không từ chối được, vui lòng thử lại');if(btn)btn.disabled=false}
      }
      async function renderRejectedList(){
        var box=document.getElementById('rejectedList');
        if(!box)return;
        try{
          var res=await sb.from('profiles').select('id,full_name,email,department,created_at').eq('is_rejected',true).order('created_at',{ascending:true});
          if(res.error)throw res.error;
          var rows=res.data||[];
          if(!rows.length){box.innerHTML='';return}
          box.innerHTML='<div class="leaderboard"><div class="rank-row rank-head"><span>🚫</span><span>Tài khoản đã từ chối ('+rows.length+')</span><span class="dept">Ngày đăng ký</span><span class="xp"></span></div>'+
            rows.map(function(it){
              var d=it.created_at?new Date(it.created_at).toLocaleDateString('vi-VN'):'—';
              return '<div class="rank-row"><b>•</b><div class="person"><div class="person-dot">'+dotAvatar(null,it.full_name)+'</div><div><strong>'+escapeHtml(it.full_name||'Học viên')+'</strong><span>'+escapeHtml(it.email||'')+(it.department?' · '+escapeHtml(it.department):'')+'</span></div></div><span class="dept">'+d+'</span><span class="xp row-actions"><button class="approve-btn" data-approve2="'+it.id+'">Duyệt</button> <button class="restore-btn" data-restore="'+it.id+'">Hoàn tác</button></span></div>';
            }).join('')+'</div>';
          box.querySelectorAll('[data-approve2]').forEach(function(b){
            b.addEventListener('click',function(){restoreUser(b.getAttribute('data-approve2'),b,true)});
          });
          box.querySelectorAll('[data-restore]').forEach(function(b){
            b.addEventListener('click',function(){restoreUser(b.getAttribute('data-restore'),b,false)});
          });
        }catch(e){box.innerHTML=''}
      }
      async function restoreUser(id,btn,approve){
        if(btn)btn.disabled=true;
        try{
          var upd=approve?{is_rejected:false,is_approved:true}:{is_rejected:false};
          var r=await sb.from('profiles').update(upd).eq('id',id);
          if(r.error)throw r.error;
          showToast(approve?'Đã duyệt tài khoản':'Đã hoàn tác từ chối — tài khoản quay lại danh sách chờ duyệt');
          renderPendingApprovals();renderAdmin();
          if(userRole==='admin'){renderPermissions();renderDirectory()}
        }catch(e){showToast('Không thực hiện được, vui lòng thử lại');if(btn)btn.disabled=false}
      }
      async function approveUser(id,btn){
        if(btn)btn.disabled=true;
        try{
          var r=await sb.from('profiles').update({is_approved:true}).eq('id',id);
          if(r.error)throw r.error;
          showToast('Đã duyệt tài khoản');
          renderPendingApprovals();renderAdmin();
          if(userRole==='admin'){renderPermissions();renderDirectory()}
        }catch(e){showToast('Không duyệt được, vui lòng thử lại');if(btn)btn.disabled=false}
      }
      /* ===== Phân trang cho các danh sách dài trong Quản trị học viên =====
         Mặc định 50 dòng/trang (có thể đổi 20/50/100). Chỉ phân trang phần HIỂN
         THỊ — mảng dữ liệu gốc (permRows/dirRows/adminRows) vẫn giữ đủ, nên
         tìm kiếm, đổi quyền, xoá tài khoản không bị ảnh hưởng. */
      var pagerState={perm:{page:1,size:50},dir:{page:1,size:50},admin:{page:1,size:50},dash:{page:1,size:50},dashAnn:{page:1,size:50},dashLaptop:{page:1,size:50},dashRoadmap:{page:1,size:50}};
      function pagerTotalPages(total,size){return Math.max(1,Math.ceil(total/size))}
      function pagerSlice(rows,key){
        var st=pagerState[key];var tp=pagerTotalPages(rows.length,st.size);
        if(st.page>tp)st.page=tp;if(st.page<1)st.page=1;
        var start=(st.page-1)*st.size;return rows.slice(start,start+st.size);
      }
      function pagerHTML(key,total){
        var st=pagerState[key];var tp=pagerTotalPages(total,st.size);
        if(tp<=1)return '';
        var start=(st.page-1)*st.size+1;var end=Math.min(total,st.page*st.size);
        var nums=[];
        if(tp<=7){for(var i=1;i<=tp;i++)nums.push(i)}
        else{
          nums.push(1);
          if(st.page>3)nums.push('…');
          [st.page-1,st.page,st.page+1].forEach(function(n){if(n>1&&n<tp&&nums.indexOf(n)<0)nums.push(n)});
          if(st.page<tp-2)nums.push('…');
          if(nums.indexOf(tp)<0)nums.push(tp);
        }
        var btns=nums.map(function(n){
          if(n==='…')return '<span class="pager-dots">…</span>';
          return '<button type="button" class="pager-btn'+(n===st.page?' active':'')+'" data-pager="'+key+'" data-page="'+n+'">'+n+'</button>';
        }).join('');
        var sizeOpts=[20,50,100].map(function(s){return '<option value="'+s+'"'+(s===st.size?' selected':'')+'>'+s+'</option>'}).join('');
        return '<div class="pager"><label class="pager-size-wrap">Hiển thị <select class="pager-size" data-pager-size="'+key+'">'+sizeOpts+'</select> dòng/trang</label><span class="pager-range">'+start+'–'+end+' / '+total+'</span><div class="pager-nav"><button type="button" class="pager-btn" data-pager="'+key+'" data-page="prev"'+(st.page<=1?' disabled':'')+'>← Trước</button>'+btns+'<button type="button" class="pager-btn" data-pager="'+key+'" data-page="next"'+(st.page>=tp?' disabled':'')+'>Sau →</button></div></div>';
      }
      function pagerRender(key){
        if(key==='perm')renderPermRows();
        else if(key==='dir')renderDirRows();
        else if(key==='admin')renderAdminRows();
        else if(key==='dash')renderDashRows();
        else if(key==='dashAnn')renderAnnReportRows();
        else if(key==='dashLaptop')renderDashLaptopGroupRows(dashLaptopOpenGroup);
      }
      document.addEventListener('click',function(e){
        var b=e.target&&e.target.closest?e.target.closest('[data-pager]'):null;
        if(!b||b.disabled)return;
        var key=b.getAttribute('data-pager');var st=pagerState[key];if(!st)return;
        var pg=b.getAttribute('data-page');
        if(pg==='prev')st.page--;
        else if(pg==='next')st.page++;
        else st.page=parseInt(pg,10)||1;
        pagerRender(key);
      });
      document.addEventListener('click',function(e){
        var b=e.target&&e.target.closest?e.target.closest('[data-my-review]'):null;
        if(!b)return;
        toggleMyQuizReview(b.getAttribute('data-my-review'),b.getAttribute('data-my-review-set'),b.getAttribute('data-my-review-panel'),b);
      });
      document.addEventListener('change',function(e){
        var s=e.target&&e.target.closest?e.target.closest('[data-pager-size]'):null;
        if(!s)return;
        var key=s.getAttribute('data-pager-size');var st=pagerState[key];if(!st)return;
        st.size=parseInt(s.value,10)||50;st.page=1;
        pagerRender(key);
      });
      var permRows=[],permWired=false;
      async function renderPermissions(){
        var sec=document.getElementById('permSection');
        var box=document.getElementById('permTable');
        if(!sec||!box||userRole!=='admin')return;
        try{
          var res=await sb.from('profiles').select('id,full_name,email,department,employee_code,role,is_approved,is_rejected,created_at').order('full_name',{ascending:true});
          if(res.error)throw res.error;
          permRows=res.data||[];
          var unitSel=document.getElementById('permUnit');
          var cur=unitSel.value;
          var units=[];
          permRows.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
          units.sort();
          unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option'+(u===cur?' selected':'')+'>'+escapeHtml(u)+'</option>'}).join('');
          if(!permWired){
            permWired=true;
            document.getElementById('permSearch').addEventListener('input',function(){pagerState.perm.page=1;renderPermRows()});
            unitSel.addEventListener('change',function(){pagerState.perm.page=1;renderPermRows()});
            box.addEventListener('change',function(e){
              var s=e.target&&e.target.closest?e.target.closest('[data-role-for]'):null;
              if(!s)return;
              changeUserRole(s.getAttribute('data-role-for'),s.value,s);
            });
            box.addEventListener('click',function(e){
              var b=e.target&&e.target.closest?e.target.closest('[data-delperm]'):null;
              if(!b)return;
              var p=null;permRows.forEach(function(x){if(x.id===b.getAttribute('data-delperm'))p=x});
              if(p)deleteAccount(p,b);
            });
          }
          renderPermRows();
          var prb=document.getElementById('permReload');
          if(prb&&!prb.dataset.wired){prb.dataset.wired='1';prb.addEventListener('click',async function(){await renderPermissions();showToast('Đã tải lại danh sách tài khoản')})}
        }catch(e){box.innerHTML='<p class="muted-center">Chưa tải được danh sách tài khoản.</p>'}
      }
      function permStatus(p){
        if(p.is_rejected)return '<span class="status-chip st-rejected">Đã từ chối</span>';
        if(p.is_approved)return '<span class="status-chip st-ok">Đang hoạt động</span>';
        return '<span class="status-chip st-pending">Chờ duyệt</span>';
      }
      function renderPermRows(){
        var box=document.getElementById('permTable');
        if(!box)return;
        var q=(document.getElementById('permSearch').value||'').toLowerCase();
        var u=document.getElementById('permUnit').value;
        var rows=permRows.filter(function(p){
          if(u&&p.department!==u)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.email||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        if(!rows.length){box.innerHTML='<p class="muted-center">Không có tài khoản nào khớp.</p>';return}
        var page=pagerSlice(rows,'perm');
        box.innerHTML='<div class="rank-row rank-head perm-row"><span>•</span><span>Tài khoản ('+rows.length+')</span><span class="dept">Trạng thái</span><span class="xp">Quyền</span><span class="xp">Thao tác</span></div>'+page.map(function(p){
          var self=p.id===currentUser.id;
          var opts=[['staff','Nhân viên'],['manager','Quản lý'],['admin','Quản trị viên']].map(function(o){
            return '<option value="'+o[0]+'"'+(p.role===o[0]?' selected':'')+'>'+o[1]+'</option>';
          }).join('');
          return '<div class="rank-row perm-row"><b>•</b><div class="person"><div class="person-dot">'+dotAvatar(null,p.full_name)+'</div><div><strong>'+escapeHtml(p.full_name||'Học viên')+(self?' (bạn)':'')+'</strong><span>'+escapeHtml(p.email||'')+(p.department?' · '+escapeHtml(p.department):'')+'</span></div></div><span class="dept">'+permStatus(p)+'</span><span class="xp"><select class="role-select" data-role-for="'+p.id+'"'+(self?' disabled title="Không thể đổi quyền của chính bạn"':'')+'>'+opts+'</select></span><span class="xp">'+(self?'<span style="font-size:12px;color:var(--muted);font-weight:600">Bạn</span>':'<button class="del-btn" data-delperm="'+p.id+'">Xoá tài khoản</button>')+'</span></div>';
        }).join('')+pagerHTML('perm',rows.length);
      }
      async function changeUserRole(id,newRole,sel){
        var p=null;permRows.forEach(function(x){if(x.id===id)p=x});
        var oldRole=p?p.role:'staff';
        if(id===currentUser.id){sel.value=oldRole;showToast('Không thể đổi quyền của chính bạn');return}
        if(newRole==='admin'&&!confirm('Cấp quyền Quản trị viên cho '+(p?p.full_name:'tài khoản này')+'? Người này sẽ có toàn quyền quản trị hệ thống.')){sel.value=oldRole;return}
        if(oldRole==='admin'&&newRole!=='admin'&&!confirm('Hạ quyền Quản trị viên của '+(p?p.full_name:'tài khoản này')+'?')){sel.value=oldRole;return}
        sel.disabled=true;
        try{
          var r=await sb.from('profiles').update({role:newRole}).eq('id',id);
          if(r.error)throw r.error;
          if(p)p.role=newRole;
          showToast('Đã cập nhật quyền cho '+(p?p.full_name:'tài khoản'));
        }catch(e){sel.value=oldRole;showToast('Không đổi quyền được, vui lòng thử lại')}
        sel.disabled=false;
      }
      var dirRows=[],dirWired=false,dirRegEmails={},dirWebOnly=[];
      async function renderDirectory(){
        var box=document.getElementById('dirTable');
        if(!box||userRole!=='admin')return;
        try{
          var res=await sb.rpc('get_staff_directory');
          if(res.error)throw res.error;
          dirRows=res.data||[];
          var pr=await sb.from('profiles').select('email,full_name,employee_code,position,department,start_date');
          if(!pr.error){dirRegEmails={};(pr.data||[]).forEach(function(x){if(x.email)dirRegEmails[x.email.toLowerCase()]=true});
            var dirEmails={};dirRows.forEach(function(d){if(d.email)dirEmails[d.email.toLowerCase()]=1});
            dirWebOnly=(pr.data||[]).filter(function(x){return x.email&&!dirEmails[x.email.toLowerCase()]}).map(function(x){return{full_name:x.full_name,email:x.email,employee_code:x.employee_code,position:x.position,department:x.department,start_date:x.start_date,web:true}});
          }
          var unitSel=document.getElementById('dirUnit');
          var cur=unitSel.value;
          var units=[];
          dirRows.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
          units.sort();
          unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option'+(u===cur?' selected':'')+'>'+escapeHtml(u)+'</option>'}).join('');
          if(!dirWired){
            dirWired=true;
            document.getElementById('dirSearch').addEventListener('input',function(){pagerState.dir.page=1;renderDirRows()});
            unitSel.addEventListener('change',function(){pagerState.dir.page=1;renderDirRows()});
            document.getElementById('dirReload').addEventListener('click',async function(){await renderDirectory();showToast('Đã tải lại danh bạ từ database')});
          }
          wireCreateSection();
          renderDirRows();
        }catch(e){box.innerHTML='<p class="muted-center">Chưa tải được danh bạ. Nếu đây là lần đầu dùng mục này, hãy chạy bản cập nhật database mới nhất (file SQL Luke gửi) rồi tải lại trang.</p>'}
      }
      function renderDirRows(){
        var box=document.getElementById('dirTable');
        if(!box)return;
        var q=(document.getElementById('dirSearch').value||'').toLowerCase();
        var u=document.getElementById('dirUnit').value;
        var rows=dirRows.concat(dirWebOnly).filter(function(p){
          if(u&&p.department!==u)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.email||'').toLowerCase().indexOf(q)<0&&(p.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        var reg=0;dirRows.forEach(function(p){if(dirRegEmails[(p.email||'').toLowerCase()])reg++});
        document.getElementById('dirSummary').textContent='Tổng '+dirRows.length+' người trong danh bạ · '+reg+' đã có tài khoản · '+(dirRows.length-reg)+' chưa đăng ký'+(dirWebOnly.length?' · cộng '+dirWebOnly.length+' tài khoản tạo trực tiếp trên web':'');
        if(!rows.length){box.innerHTML='<p class="muted-center">Không có ai khớp.</p>';return}
        var dirPage=pagerSlice(rows,'dir');
        box.innerHTML='<div class="rank-row rank-head"><span>•</span><span>Nhân sự ('+rows.length+')</span><span class="dept">Đơn vị</span><span class="xp">Trạng thái</span></div>'+dirPage.map(function(p){
          var has=p.web?true:!!dirRegEmails[(p.email||'').toLowerCase()];
          var sdp=p.start_date?String(p.start_date).slice(0,10).split('-'):null;
          var meta=(p.employee_code?p.employee_code+' · ':'')+(p.position||'')+(sdp?' · Vào '+sdp[2]+'/'+sdp[1]+'/'+sdp[0]:'')+(p.web?' · Tạo trên web':'');
          return '<div class="rank-row"><b>•</b><div class="person"><div class="person-dot">'+dotAvatar(null,p.full_name)+'</div><div><strong>'+escapeHtml(p.full_name||'Nhân sự')+'</strong><span>'+escapeHtml(p.email||'')+(meta?' · '+escapeHtml(meta):'')+'</span></div></div><span class="dept">'+escapeHtml(p.department||'—')+'</span><span class="xp">'+(has?'<span class="status-chip st-ok">Đã có tài khoản</span>':'<span class="status-chip st-pending">Chưa đăng ký</span>')+'</span></div>';
        }).join('')+pagerHTML('dir',rows.length);
      }
      var lastUid=null;
      async function deleteAccount(p,btn){
        var label=(p.full_name||'tài khoản này')+' ('+(p.email||'')+')';
        if(!confirm('Xoá tài khoản '+label+'?\n\nToàn bộ tiến trình học, điểm XP và lượt làm bài của người này sẽ bị xoá vĩnh viễn. Người này muốn dùng lại phải ĐĂNG KÝ LẠI từ đầu bằng email.'))return;
        if(!confirm('Xác nhận lần cuối: xoá hẳn tài khoản '+label+'?'))return;
        if(btn)btn.disabled=true;
        try{
          var r=await sb.rpc('admin_delete_user',{target_id:p.id});
          if(r.error)throw r.error;
          showToast('Đã xoá tài khoản '+label);
          renderAdmin();
          renderPendingApprovals();
          if(userRole==='admin'){renderPermissions();renderDirectory()}
        }catch(e){
          var m=(e&&e.message)||'';
          if(m.indexOf('admin_delete_user')>-1||m.indexOf('does not exist')>-1||m.indexOf('404')>-1){showToast('Chưa xoá được — database chưa có chức năng xoá. Hãy chạy file SQL v10 Luke gửi rồi thử lại.')}
          else{showToast('Không xoá được tài khoản, vui lòng thử lại')}
          if(btn)btn.disabled=false;
        }
      }
      /* ===== Quản trị công cụ · Bảng phân quyền + Tiến độ theo phạm vi (SQL v11) =====
         Bảng phân quyền là lớp quyền RIÊNG, độc lập với quyền 3 cấp (profiles.role).
         Mọi hàm dưới đây đều chịu được việc bảng role_permissions chưa tồn tại
         (Kem chưa chạy SQL v11): lúc đó bảng hiện hướng dẫn chạy SQL, không crash. */
      var ptRows=[],ptGrants={},ptState={},ptBase={},ptWired=false;
      var scopeRows=[],scopeWired=false;
      var adminTab='students';
      var PT_ROLES=['Quản trị viên','PNS','BLĐ','AM','QLCN','Phó QL','Trưởng phòng/Bộ phận','Nhân viên'];
      var PT_SCOPES=[['all','Toàn hệ thống'],['all_stores','Tất cả chi nhánh'],['region1','Khu vực 1'],['region2','Khu vực 2'],['own_branch','Chi nhánh của mình'],['own_dept','Phòng ban của mình'],['none','—']];
      function ptScopeLabel(s){for(var i=0;i<PT_SCOPES.length;i++)if(PT_SCOPES[i][0]===s)return PT_SCOPES[i][1];return '—'}
      /* Gợi ý vai trò từ chức vụ/phòng ban trong hồ sơ (Kem sửa tay được trong bảng). */
      function suggestRole(p){
        if(p.role==='admin')return 'Quản trị viên';
        var pos=String(p.position||''),dep=String(p.department||'');
        if(/HĐQT|Chủ tịch/i.test(pos)||dep==='HĐQT')return 'BLĐ';
        if(/Quản lý khu vực|\(AM\)|\bAM\b/i.test(pos))return 'AM';
        if(dep==='Phòng HCNS')return 'PNS';
        if(/Phó Quản lý/i.test(pos))return 'Phó QL';
        if(/Quản lý chi nhánh/i.test(pos))return 'QLCN';
        if(/Trưởng phòng|Trưởng bộ phận|QL Khối/i.test(pos))return 'Trưởng phòng/Bộ phận';
        return 'Nhân viên';
      }
      function suggestScope(role){
        if(role==='Quản trị viên'||role==='PNS'||role==='BLĐ')return 'all';
        if(role==='AM')return 'all_stores';
        if(role==='QLCN'||role==='Phó QL')return 'own_branch';
        if(role==='Trưởng phòng/Bộ phận')return 'own_dept';
        return 'none';
      }
      function suggestPerms(role){
        if(role==='Quản trị viên'||role==='PNS'||role==='BLĐ'||role==='AM')return{v:true,d:true,c:true};
        if(role==='QLCN'||role==='Phó QL'||role==='Trưởng phòng/Bộ phận')return{v:true,d:true,c:false};
        return{v:false,d:false,c:false};
      }
      function ptVal(st){return{role:st.role,scope:st.scope,v:!!st.v,d:!!st.d,c:!!st.c}}
      function ptIsDirty(id){return ptState[id]&&ptBase[id]&&JSON.stringify(ptVal(ptState[id]))!==JSON.stringify(ptBase[id])}
      function ptDirtyIds(){return Object.keys(ptState).filter(function(id){return ptIsDirty(id)})}
      function ptChip(id){
        var st=ptState[id];if(!st)return '';
        if(ptIsDirty(id))return '<span class="pt-chip pt-dirty">Chưa lưu</span>';
        if(st.saved)return '<span class="pt-chip pt-saved">Đã lưu</span>';
        return '<span class="pt-chip pt-suggest">Đề xuất</span>';
      }
      function ptRefreshSaveBtn(){
        var btn=document.getElementById('ptSave'),msg=document.getElementById('ptSaveMsg');
        var n=ptDirtyIds().length;
        if(btn)btn.textContent=n?('Lưu phân quyền ('+n+' thay đổi)'):'Lưu phân quyền';
        if(msg)msg.textContent=n?('Có '+n+' dòng chưa lưu — bấm Lưu để áp dụng.'):'';
      }
      async function renderPermTool(){
        var box=document.getElementById('ptTable');
        var saveBtn=document.getElementById('ptSave');
        if(!box||userRole!=='admin')return;
        if(!ptWired){
          ptWired=true;
          document.getElementById('ptSearch').addEventListener('input',renderPtRows);
          document.getElementById('ptRole').addEventListener('change',renderPtRows);
          document.getElementById('ptReload').addEventListener('click',async function(){ptGrants={};ptState={};ptBase={};await renderPermTool();showToast('Đã tải lại bảng phân quyền')});
          box.addEventListener('change',function(e){
            var el=e.target;if(!el||!el.getAttribute)return;
            var id=el.getAttribute('data-pt-for');if(!id)return;
            var st=ptState[id];if(!st)return;
            var kind=el.getAttribute('data-pt-kind');
            if(kind==='role'){
              st.role=el.value;
              /* Đổi vai trò thì gợi ý lại quyền/phạm vi theo vai trò mới — Kem vẫn sửa tiếp được. */
              var sp=suggestPerms(st.role);st.v=sp.v;st.d=sp.d;st.c=sp.c;st.scope=suggestScope(st.role);
              renderPtRows();
            }else if(kind==='scope'){st.scope=el.value}
            else if(kind==='v'){st.v=el.checked}
            else if(kind==='d'){st.d=el.checked}
            else if(kind==='c'){st.c=el.checked}
            else{return}
            var chip=document.querySelector('[data-pt-chip="'+id+'"]');
            if(chip)chip.innerHTML=ptChip(id);
            ptRefreshSaveBtn();
          });
          if(saveBtn)saveBtn.addEventListener('click',savePermTool);
        }
        box.innerHTML='<p class="muted-center">Đang tải bảng phân quyền…</p>';
        try{
          var res=await sb.from('profiles').select('id,full_name,email,department,employee_code,role,position,is_approved,is_rejected').order('full_name',{ascending:true});
          if(res.error)throw res.error;
          ptRows=res.data||[];
          var gr=await sb.from('role_permissions').select('user_id,role_label,scope,can_view_progress,can_view_details,can_cross_block');
          if(gr.error)throw gr.error;
          ptGrants={};(gr.data||[]).forEach(function(g){ptGrants[g.user_id]=g});
          ptState={};ptBase={};
          ptRows.forEach(function(p){
            var g=ptGrants[p.id],st;
            if(g){st={role:g.role_label,scope:g.scope,v:!!g.can_view_progress,d:!!g.can_view_details,c:!!g.can_cross_block,saved:true}}
            else{var role=suggestRole(p),sp2=suggestPerms(role);st={role:role,scope:suggestScope(role),v:sp2.v,d:sp2.d,c:sp2.c,saved:false}}
            ptState[p.id]=st;ptBase[p.id]=ptVal(st);
          });
          if(saveBtn)saveBtn.disabled=false;
          renderPtRows();
        }catch(e){
          box.innerHTML='<p class="muted-center">Chưa tải được bảng phân quyền. Nếu đây là lần đầu dùng mục này, hãy chạy file SQL v11 (supabase-v11-permission-table.sql) rồi tải lại trang.</p>';
          if(saveBtn)saveBtn.disabled=true;
        }
      }
      function renderPtRows(){
        var box=document.getElementById('ptTable');
        if(!box)return;
        var q=(document.getElementById('ptSearch').value||'').toLowerCase();
        var rf=document.getElementById('ptRole').value;
        var rows=ptRows.filter(function(p){
          var st=ptState[p.id];if(!st)return false;
          if(rf&&st.role!==rf)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.email||'').toLowerCase().indexOf(q)<0&&(p.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        if(!rows.length){box.innerHTML='<p class="muted-center">Không có nhân sự nào khớp.</p>';ptRefreshSaveBtn();return}
        box.innerHTML='<div class="pt-wrap"><table class="pt-table"><thead><tr><th>Nhân sự</th><th>Vai trò (gợi ý)</th><th>Phạm vi</th><th>Xem tiến độ + Dashboard</th><th>Xem bài làm &amp; điểm</th><th>Học bài khối khác</th><th></th></tr></thead><tbody>'+
          rows.map(function(p){
            var st=ptState[p.id];
            var roleOpts=PT_ROLES.map(function(r){return '<option'+(st.role===r?' selected':'')+'>'+r+'</option>'}).join('');
            var scopeOpts=PT_SCOPES.map(function(s){return '<option value="'+s[0]+'"'+(st.scope===s[0]?' selected':'')+'>'+s[1]+'</option>'}).join('');
            var meta=escapeHtml(p.email||'')+(p.department?' · '+escapeHtml(p.department):'')+(p.employee_code?' · '+escapeHtml(p.employee_code):'')+'<br>'+permStatus(p);
            return '<tr><td><div class="person"><div class="person-dot">'+dotAvatar(null,p.full_name)+'</div><div><strong>'+escapeHtml(p.full_name||'Học viên')+(p.id===currentUser.id?' (bạn)':'')+'</strong><span>'+meta+'</span></div></div></td>'+
              '<td><select class="role-select" data-pt-for="'+p.id+'" data-pt-kind="role">'+roleOpts+'</select></td>'+
              '<td><select class="role-select" data-pt-for="'+p.id+'" data-pt-kind="scope">'+scopeOpts+'</select></td>'+
              '<td><input type="checkbox" data-pt-for="'+p.id+'" data-pt-kind="v"'+(st.v?' checked':'')+' aria-label="Xem tiến độ"></td>'+
              '<td><input type="checkbox" data-pt-for="'+p.id+'" data-pt-kind="d"'+(st.d?' checked':'')+' aria-label="Xem bài làm và điểm"></td>'+
              '<td><input type="checkbox" data-pt-for="'+p.id+'" data-pt-kind="c"'+(st.c?' checked':'')+' aria-label="Học bài khối khác"></td>'+
              '<td data-pt-chip="'+p.id+'">'+ptChip(p.id)+'</td></tr>';
          }).join('')+'</tbody></table></div>';
        ptRefreshSaveBtn();
      }
      async function savePermTool(){
        var ids=ptDirtyIds();
        if(!ids.length){showToast('Chưa có thay đổi nào để lưu');return}
        if(!confirm('Lưu phân quyền cho '+ids.length+' người? Quyền mới có hiệu lực ngay sau khi lưu.'))return;
        var btn=document.getElementById('ptSave');if(btn)btn.disabled=true;
        try{
          var rows=ids.map(function(id){
            var st=ptState[id],p=null;
            ptRows.forEach(function(x){if(x.id===id)p=x});
            return{user_id:id,email:p?p.email:null,employee_code:p?p.employee_code:null,role_label:st.role,scope:st.scope,can_view_progress:st.v,can_view_details:st.d,can_cross_block:st.c,updated_by:currentUser.id,updated_at:new Date().toISOString()};
          });
          var r=await sb.from('role_permissions').upsert(rows,{onConflict:'user_id'});
          if(r.error)throw r.error;
          ids.forEach(function(id){ptBase[id]=ptVal(ptState[id]);ptState[id].saved=true});
          renderPtRows();
          showToast('Đã lưu phân quyền cho '+ids.length+' người');
        }catch(e){showToast('Không lưu được phân quyền — kiểm tra lại SQL v11 đã chạy chưa rồi thử lại')}
        if(btn)btn.disabled=false;
      }
      function lessonLabel(id){
        var map={'bai-3-4-van-hoa-phuc-vu':'Quy tắc 4C — Quiz 10 câu','khao-sat-module-01':'Khảo sát Bài 1 (10 câu)','khao-sat-chang-2':'Khảo sát Chặng 2 — Quy định, Nội quy (10 câu)','khao-sat-chang-5':'Khảo sát Chặng 5 — Quy định 4 Không và 12 Không (10 câu)','mini-game-vuot-ai-4c':'Game Vượt ải 4C (tổng kết)','mini-game-chay-cung-fastie':'Game Chạy cùng Fastie (4C Nội bộ)','mini-game-vuot-ai-4c-ai-1':'Game 4C · Ải 1 Chủ động','mini-game-vuot-ai-4c-ai-2':'Game 4C · Ải 2 Cười','mini-game-vuot-ai-4c-ai-3':'Game 4C · Ải 3 Chào'};
        return map[id]||id;
      }
      async function renderScopeProgress(){
        var box=document.getElementById('scopeTable');
        if(!box)return;
        if(!(userRole==='admin'||(myPerms&&myPerms.can_view_progress))){
          box.innerHTML='<p class="muted-center">Bạn chưa được cấp quyền xem tiến độ. Quản trị viên cấp quyền trong Bảng phân quyền.</p>';
          var dd=document.getElementById('scopeDetail');if(dd)dd.hidden=true;
          return;
        }
        box.innerHTML='<p class="muted-center">Đang tải tiến độ…</p>';
        try{
          var res=await sb.rpc('get_dashboard_progress');
          if(res.error)throw res.error;
          scopeRows=res.data||[];
          var unitSel=document.getElementById('scopeUnit');
          var cur=unitSel.value,units=[];
          scopeRows.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
          units.sort();
          unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option'+(u===cur?' selected':'')+'>'+escapeHtml(u)+'</option>'}).join('');
          if(!scopeWired){
            scopeWired=true;
            document.getElementById('scopeSearch').addEventListener('input',renderScopeRows);
            unitSel.addEventListener('change',renderScopeRows);
            document.getElementById('scopeReload').addEventListener('click',async function(){await renderScopeProgress();showToast('Đã tải lại tiến độ')});
            box.addEventListener('click',function(e){
              var b=e.target&&e.target.closest?e.target.closest('[data-scope-detail]'):null;
              if(!b)return;
              renderScopeDetail(b.getAttribute('data-scope-detail'));
            });
          }
          renderScopeRows();
        }catch(e){
          box.innerHTML='<p class="muted-center">Chưa tải được tiến độ. Nếu đây là lần đầu dùng mục này, hãy chạy file SQL v13 (supabase-v13-dashboard-progress.sql) rồi tải lại trang.</p>';
        }
      }
      function renderScopeRows(){
        var box=document.getElementById('scopeTable');
        if(!box)return;
        var q=(document.getElementById('scopeSearch').value||'').toLowerCase();
        var u=document.getElementById('scopeUnit').value;
        var rows=scopeRows.filter(function(p){
          if(u&&p.department!==u)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        var canDetail=userRole==='admin'||(myPerms&&myPerms.can_view_details);
        if(!rows.length){box.innerHTML='<p class="muted-center">Không có nhân sự nào trong phạm vi của bạn.</p>';return}
        box.innerHTML='<div class="rank-row rank-head scope-row"><span>•</span><span>Nhân sự ('+rows.length+')</span><span class="xp">Tổng XP</span></div>'+rows.map(function(p){
          var total=p.lessons_total||3;var pct=Math.round((p.lessons_done||0)*100/total);
          var last=p.last_activity?new Date(p.last_activity).toLocaleDateString('vi-VN'):'Chưa học';
          var btn=canDetail?'<button class="restore-btn" data-scope-detail="'+p.user_id+'">Xem bài làm</button>':'<span style="font-size:11px;color:var(--muted);font-weight:600">Chưa cấp quyền xem chi tiết</span>';
          return '<div class="rank-row scope-row"><b>•</b><div class="person"><div class="person-dot">'+dotAvatar(null,p.full_name)+'</div><div><strong>'+escapeHtml(p.full_name||'Học viên')+'</strong><span>'+escapeHtml(p.department||'')+(p.employee_code?' · '+escapeHtml(p.employee_code):'')+'</span><span class="scope-prog">'+(p.lessons_done||0)+'/'+total+' bài · '+pct+'% · Hoạt động gần nhất: '+last+'</span></div></div><span class="xp row-actions"><b style="margin-right:10px">'+fmt(p.total_xp)+'</b>'+btn+'</span></div>';
        }).join('');
      }
      /* "Xem bài làm" chi tiết từng câu (Kem 22/11, theo góp ý chị Quỳnh):
         - Lúc nộp bài, mỗi bộ quiz lưu đáp án đã chọn vào quiz_attempts.answers dạng {set, picks}.
         - QLCN bấm vào 1 lượt làm bài trong chi tiết → mở review từng câu (đề + đáp án đọc từ HTML tĩnh của chính bộ đó).
         - Lượt làm chưa có answers (nộp trước 23/11, game Chặng 4) chỉ hiện điểm như trước. */
      var QUIZ_SET_SEL={
        sq:['.sq-question','.sq-option'],
        sq2:['.sq2-question','.sq2-option'],
        sq2o:['.sq2o-question','.sq2o-option'],
        sq3tn:['.sq3tn-question','.sq3tn-option'],
        sq3tv:['.sq3tv-question','.sq3tv-option'],
        sq3tc:['.sq3tc-question','.sq3tc-option'],
        sq5:['.sq5-question','.sq5-option'],
        q4:['#lessonQuiz .question','.option']
      };
      function quizSetQuestions(setKey){
        /* Laptop Nhom 1 (set 'sqlaptop'): quiz KHONG co trong HTML tinh — cau hoi
           duoc sinh tu mang LAPTOP_QUIZ khi mo deck — nen doc truc tiep tu mang,
           khong doc DOM. Truoc day thieu nhanh nay: quizSetQuestions('sqlaptop')
           tra null -> attemptReviewHTML tra '' -> bam "Xem tung cau" trong bai
           lam Laptop mo ra khung TRONG (10/12 Kem bao "bam vao roi nhung khong
           xem duoc"). Cac bo khac van doc tu HTML tinh nhu cu. */
        if(setKey==='sqlaptop'){
          if(typeof LAPTOP_QUIZ==='undefined'||!LAPTOP_QUIZ||!LAPTOP_QUIZ.length)return null;
          return LAPTOP_QUIZ.map(function(item){return{q:item.q,opts:item.o.slice(),answer:item.a}});
        }
        var sel=QUIZ_SET_SEL[setKey];if(!sel)return null;
        var nodes=document.querySelectorAll(sel[0]);if(!nodes||!nodes.length)return null;
        var out=[];
        nodes.forEach(function(q){
          var p=q.querySelector('p');
          var opts=[];q.querySelectorAll(sel[1]).forEach(function(o){opts.push(o.textContent)});
          out.push({q:p?p.textContent:'',opts:opts,answer:Number(q.dataset.answer)});
        });
        return out;
      }
      function quizPicksFrom(nodes){
        var picks=[];
        (nodes||[]).forEach(function(q){
          var sel=null;try{sel=q.querySelector('.selected')}catch(e){sel=null}
          var idx=null;
          if(sel){var btns=q.querySelectorAll('button');idx=Array.prototype.indexOf.call(btns,sel);if(idx<0)idx=null}
          if(idx===null&&q.dataset&&q.dataset.selected!==undefined&&q.dataset.selected!==''&&q.dataset.selected!==null){idx=Number(q.dataset.selected)}
          picks.push((idx===null||idx===undefined||isNaN(idx))?null:idx);
        });
        return picks;
      }
      function attemptReviewHTML(questions,picks){
        if(!questions||!questions.length)return '';
        return questions.map(function(qq,idx){
          var pick=(picks&&idx<picks.length)?picks[idx]:null;
          var ok=pick!==null&&pick!==undefined&&pick===qq.answer;
          var opts=qq.opts.map(function(op,oi){
            var cls='',tag='';
            if(oi===qq.answer){cls=' rv-correct';tag=' ✓ Đáp án đúng'}
            if(pick===oi&&oi!==qq.answer){cls=' rv-wrong';tag=' ✗ Bạn chọn'}
            if(pick===oi&&oi===qq.answer){tag=' ✓ Bạn chọn'}
            return '<div class="rv-opt'+cls+'">'+escapeHtml(op)+(tag?'<span class="rv-tag">'+tag+'</span>':'')+'</div>';
          }).join('');
          return '<div class="rv-q"><p>'+escapeHtml(qq.q)+'</p>'+opts+'<p class="rv-mark">'+(ok?'✓ Trả lời đúng':(pick===null||pick===undefined?'— Chưa trả lời câu này':'✗ Trả lời sai'))+'</p></div>';
        }).join('');
      }
/* Xem lai bai lam cua chinh minh (Kem chot 25/11/2026 theo goi y anh Vu):
   chi bai DAT >= 8/10 moi xem duoc tung cau; bai rot van giu (quy tac 8/10).
   Dap an tung cau da luu tu 23/11 (v47) trong quiz_attempts.answers {set,picks}. */
      function latestPassedQuizAttempt(lessonId,setKey){
        var best=null;
        (myQuizAttempts||[]).forEach(function(a){
          if(a.lesson_id!==lessonId)return;
          if((a.score||0)<passScoreFor(a.total||10))return;
          var ans=a.answers;if(typeof ans==='string'){try{ans=JSON.parse(ans)}catch(e){ans=null}}
          if(!ans||!ans.set||!ans.picks)return;
          if(setKey&&ans.set!==setKey)return;
          if(!best||new Date(a.created_at||0)>new Date(best.created_at||0))best=a;
        });
        return best;
      }
      function toggleMyQuizReview(lessonId,setKey,panelId,btn){
        var panel=document.getElementById(panelId);if(!panel)return;
        if(!panel.hidden){panel.hidden=true;if(btn)btn.textContent='Xem lại bài làm';return;}
        var att=latestPassedQuizAttempt(lessonId,setKey);
        if(!att){panel.innerHTML='<p class="rv-note">Chưa lưu chi tiết từng câu (chỉ bài làm từ 23/11 mới xem được).</p>';}
        else{
          var ans=att.answers;if(typeof ans==='string'){try{ans=JSON.parse(ans)}catch(e){ans=null}}
          panel.innerHTML=attemptReviewHTML(quizSetQuestions(ans?ans.set:setKey),ans&&ans.picks);
        }
        panel.hidden=false;if(btn)btn.textContent='Ẩn bài làm ▾';
        panel.scrollIntoView({behavior:'smooth',block:'nearest'});
      }
      async function renderScopeDetail(userId,opts){
        opts=opts||{};
        var box=document.getElementById(opts.boxId||'scopeDetail');
        if(!box)return;
        if(!(userRole==='admin'||(myPerms&&myPerms.can_view_details))){showToast('Bạn chưa được cấp quyền xem bài làm chi tiết');return}
        var srcRows=opts.rows||scopeRows;
        var closeId=opts.closeId||'scopeDetailClose';
        var p=null;srcRows.forEach(function(x){if(x.user_id===userId)p=x});
        box.hidden=false;
        box.innerHTML='<div class="side-card"><h3>Bài làm của '+(p?escapeHtml(p.full_name):'nhân sự')+'</h3><p class="muted-center">Đang tải…</p></div>';
        box.scrollIntoView({behavior:'smooth',block:'nearest'});
        try{
          var res=await sb.rpc('get_user_attempts',{target_id:userId});
          if(res.error)throw res.error;
          var rows=res.data||[];
          var body='';
          if(!rows.length){body='<p>Chưa có lượt làm bài nào.</p>'}
          else{
            body=rows.map(function(a,ai){
              var d=a.at?new Date(a.at).toLocaleDateString('vi-VN'):'—';
              var line=a.kind==='quiz'?('Quiz: '+(a.score==null?'—':a.score)+'/'+(a.total==null?'—':a.total)+' · +'+fmt(a.xp_earned)+' XP'):('Bài học: '+(a.completed?'Đã hoàn thành':'Chưa hoàn thành')+' · +'+fmt(a.xp_earned)+' XP');
              var ans=a.answers;if(typeof ans==='string'){try{ans=JSON.parse(ans)}catch(e){ans=null}}
              var hasReview=a.kind==='quiz'&&ans&&ans.set&&ans.picks;
              var head='<div><strong>'+escapeHtml(lessonLabel(a.lesson_id))+'</strong><span>'+line+'</span>';
              if(!hasReview){
                if(a.kind==='quiz')head+='<span class="rv-note">Chưa lưu chi tiết từng câu (chỉ bài làm từ 23/11 mới xem được).</span>';
                return '<div class="scope-attempt">'+head+'</div><span class="scope-date">'+d+'</span></div>';
              }
              return '<div class="scope-attempt scope-attempt--click" data-review="'+ai+'" role="button" tabindex="0">'+head+'<span class="rv-more">Xem từng câu ▸</span></div><span class="scope-date">'+d+'</span></div><div class="attempt-review" id="attemptReview-'+ai+'" hidden></div>';
            }).join('');
          }
          box.innerHTML='<div class="side-card"><h3>Bài làm của '+(p?escapeHtml(p.full_name):'nhân sự')+'</h3>'+body+'<div style="margin-top:12px"><button class="btn-secondary" id="'+closeId+'" type="button">Đóng</button></div></div>';
          var c=document.getElementById(closeId);
          if(c)c.addEventListener('click',function(){box.hidden=true});
          box.querySelectorAll('[data-review]').forEach(function(el){
            el.addEventListener('click',function(){
              var idx=el.getAttribute('data-review');
              var panel=document.getElementById('attemptReview-'+idx);
              if(!panel)return;
              var more=el.querySelector('.rv-more');
              if(panel.hidden){
                if(!panel.dataset.filled){
                  var a=rows[Number(idx)];
                  var ans=a&&a.answers;if(typeof ans==='string'){try{ans=JSON.parse(ans)}catch(e){ans=null}}
                  panel.innerHTML=attemptReviewHTML(ans?quizSetQuestions(ans.set):null,ans&&ans.picks);
                  panel.dataset.filled='1';
                }
                panel.hidden=false;el.classList.add('open');
                if(more)more.textContent='Ẩn chi tiết ▾';
              }else{
                panel.hidden=true;el.classList.remove('open');
                if(more)more.textContent='Xem từng câu ▸';
              }
            });
          });
          box.scrollIntoView({behavior:'smooth',block:'nearest'});
        }catch(e){
          var _m=(e&&e.message)||'';
          box.innerHTML='<div class="side-card"><h3>Bài làm</h3><p class="muted-center">Chưa tải được bài làm, vui lòng thử lại sau.'+(_m?' Chi tiết kỹ thuật: '+escapeHtml(_m):'')+'</p></div>';
          box.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
      }
      /* ===== Quản trị công cụ · Cài đặt bài học (SQL v12) =====
         1 dòng / chặng: công tắc Mở + hạn nộp. Lưu bằng upsert toàn bộ 5 dòng.
         Chưa chạy SQL v12 thì hiện hướng dẫn, không crash. */
      var lsState={},lsBase={},lsWired=false;
      function lsVal(st){return{open:!!st.open,deadline:st.deadline||''}}
      function lsIsDirty(id){return lsState[id]&&lsBase[id]&&JSON.stringify(lsVal(lsState[id]))!==JSON.stringify(lsBase[id])}
      /* Cài đặt bài học gồm cả 2 lộ trình (Kem chốt 16/11, sua 18/11): 5 chặng Cửa hàng + 1 chặng
         riêng của Văn phòng (Văn hoá 4C nội bộ; Phúc lợi Công đoàn bo 18/11). Chặng 1/2/4 dùng
         chung id nên chỉ liệt kê một lần. */
      function lsAllLessons(){return COMMON_LESSONS.concat(OFFICE_LESSONS.filter(function(L){return L.id==='van-hoa-4c-noi-bo'}))}
      function lsDirtyCount(){return lsAllLessons().filter(function(L){return lsIsDirty(L.id)}).length}
      function lsRefreshSaveBtn(){
        var btn=document.getElementById('lsSave'),msg=document.getElementById('lsSaveMsg');
        var n=lsDirtyCount();
        if(btn)btn.textContent=n?('Lưu cài đặt bài học ('+n+' thay đổi)'):'Lưu cài đặt bài học';
        if(msg)msg.textContent=n?('Có '+n+' chặng chưa lưu — bấm Lưu để áp dụng.'):'';
      }
      async function renderLessonSettings(){
        var box=document.getElementById('lsTable');
        var saveBtn=document.getElementById('lsSave');
        if(!box||userRole!=='admin')return;
        if(!lsWired){
          lsWired=true;
          box.addEventListener('change',function(e){
            var el=e.target;if(!el||!el.getAttribute)return;
            var id=el.getAttribute('data-ls-for');if(!id)return;
            var st=lsState[id];if(!st)return;
            if(el.getAttribute('data-ls-kind')==='open')st.open=el.checked;
            else if(el.getAttribute('data-ls-kind')==='deadline'){
              var v=(el.value||'').trim();
              if(v&&!isValidDeadlineInput(v)){showToast('Ngày không hợp lệ — nhập theo dạng dd/mm/yyyy, thêm giờ nếu muốn khóa đúng giờ (ví dụ 12/11/2026 17:00)');el.value=st.deadline||'';return;}
              if(v){v=normalizeDeadlineInput(v);el.value=v;}
              st.deadline=v;
            }
            else return;
            lsRefreshSaveBtn();
          });
          if(saveBtn)saveBtn.addEventListener('click',saveLessonSettings);
        }
        box.innerHTML='<p class="muted-center">Đang tải cài đặt bài học…</p>';
        try{
          var res=await sb.from('lesson_settings').select('lesson_id,is_open,deadline');
          if(res.error)throw res.error;
          var map={};(res.data||[]).forEach(function(r){map[r.lesson_id]=r});
          lsState={};lsBase={};
          lsAllLessons().forEach(function(L,i){
            var r=map[L.id];
            var st;
            if(r)st={open:!!r.is_open,deadline:deadlineIsoToInput(r.deadline)};
            else st={open:i===0||i===3,deadline:''}; /* mặc định khớp seed v12: chặng 1 + 4 mở; chặng Văn phòng mặc định mở */
            lsState[L.id]=st;lsBase[L.id]=lsVal(st);
          });
          if(saveBtn)saveBtn.disabled=false;
          renderLsRows();
        }catch(e){
          box.innerHTML='<p class="muted-center">Chưa tải được cài đặt bài học. Nếu đây là lần đầu dùng mục này, hãy chạy file SQL v12 (supabase-v12-lesson-settings-5-chang.sql) rồi tải lại trang.</p>';
          if(saveBtn)saveBtn.disabled=true;
        }
      }
      function renderLsRows(){
        var box=document.getElementById('lsTable');
        if(!box)return;
        box.innerHTML='<div class="pt-wrap"><table class="pt-table"><thead><tr><th>Chặng</th><th>Mở</th><th>Hạn nộp</th><th>Trạng thái hiện tại</th></tr></thead><tbody>'+
          lsAllLessons().map(function(L,i){
            var st=lsState[L.id]||{open:false,deadline:''};
            var isOffice=L.id==='van-hoa-4c-noi-bo';
            var _rm=isOffice?'office':'store';
            var _idx=lessonsFor(_rm).findIndex(function(x){return x.id===L.id});
            var cur;
            if(_idx>=0&&commonLessonDone(_idx,_rm))cur='Đã hoàn thành';
            else if(st.deadline&&new Date(deadlineInputToIso(st.deadline)).getTime()<Date.now())cur='Đã hết hạn — sẽ khóa';
            else if(!st.open)cur='Chưa mở';
            else cur='Đang mở'+(st.deadline?' · hết hạn '+fmtDeadlineDate(deadlineInputToIso(st.deadline)):' · không hạn nộp');
            var _label=isOffice?('Văn phòng · Chặng '+(_idx+1)+' · '+L.name):('Chặng '+(i+1)+' · '+L.name);
            return '<tr><td><strong>'+escapeHtml(_label)+'</strong><br><span style="color:var(--muted);font-size:12px">'+escapeHtml(L.desc)+'</span></td>'+
              '<td><input type="checkbox" data-ls-for="'+L.id+'" data-ls-kind="open"'+(st.open?' checked':'')+' aria-label="Mở chặng '+(i+1)+'"></td>'+
              '<td><input type="text" class="ls-date" inputmode="numeric" maxlength="16" autocomplete="off" placeholder="dd/mm/yyyy HH:MM" data-ls-for="'+L.id+'" data-ls-kind="deadline" value="'+escapeHtml(st.deadline)+'" aria-label="Hạn nộp chặng '+(i+1)+' (dd/mm/yyyy HH:MM)"></td>'+
              '<td style="font-size:13px;font-weight:600">'+escapeHtml(cur)+'</td></tr>';
          }).join('')+'</tbody></table></div>'+
          '<p class="perm-sub" style="margin-top:10px">Nhập ngày theo dạng dd/mm/yyyy, thêm giờ nếu muốn khóa đúng giờ (ví dụ 12/11/2026 17:00 thì đúng 17:00 hôm đó sẽ khóa). Không nhập giờ thì tính đến cuối ngày (23:59). Quá hạn mà nhân sự chưa làm xong thì bài tự khóa. Để trống hạn nộp là không giới hạn.</p>';
        lsRefreshSaveBtn();
      }
      async function saveLessonSettings(){
        var btn=document.getElementById('lsSave');
        if(btn)btn.disabled=true;
        try{
          var rows=lsAllLessons().map(function(L){
            var st=lsState[L.id]||{open:false,deadline:''};
            return{lesson_id:L.id,is_open:!!st.open,deadline:deadlineInputToIso(st.deadline)};
          });
          var res=await sb.from('lesson_settings').upsert(rows,{onConflict:'lesson_id'});
          if(res.error)throw res.error;
          lsAllLessons().forEach(function(L){lsBase[L.id]=lsVal(lsState[L.id])});
          lsRefreshSaveBtn();
          await loadLessonSettings();
          renderCommonLessons('store');renderCommonLessons('office');
          showToast('Đã lưu cài đặt bài học');
        }catch(e){
          showToast('Chưa lưu được — kiểm tra lại rồi thử lại');
        }finally{
          if(btn)btn.disabled=false;
        }
      }
      function switchAdminTab(name){
        adminTab=name;
        var st=document.getElementById('adminStudents'),tl=document.getElementById('adminTools');
        if(st)st.hidden=name!=='students';
        if(tl)tl.hidden=name!=='tools';
        document.querySelectorAll('[data-admintab]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-admintab')===name)});
        if(name==='tools'){
          var pts=document.getElementById('permToolSection');
          if(pts)pts.hidden=userRole!=='admin';
          var lss=document.getElementById('lessonSettingsSection');
          if(lss)lss.hidden=userRole!=='admin';
          var ans=document.getElementById('annSection');
          if(ans)ans.hidden=userRole!=='admin';
          renderPermTool();
          renderScopeProgress();
          renderLessonSettings();
          renderAnnAdmin();
        }else if(canModerate()){
          renderPendingApprovals();
          if(userRole==='admin'){renderPermissions();renderDirectory()}
          renderAdmin();
        }
      }

      /* ============ Dashboard (báo cáo tiến độ) ============ */
      var REGION_OF={'Lê Hồng Phong':'KV1','Âu Cơ':'KV1','Hoàng Văn Thụ':'KV1','Hậu Giang':'KV1','Quang Trung':'KV1','Tô Ký':'KV1','Khánh Hội':'KV2','Nguyễn Thị Thập':'KV2','Xô Viết Nghệ Tĩnh':'KV2','Võ Văn Ngân':'KV2','Lê Văn Việt':'KV2','Nguyễn An Ninh':'KV2'};
      function isStoreDept(d){return String(d||'').indexOf('Chi nhánh')===0}
      function branchRegion(d){var n=String(d||'').replace(/^Chi nhánh\s*/,'');return REGION_OF[n]||null}
      function canViewDashboard(){return userRole==='admin'||(myPerms&&myPerms.can_view_progress)}
      function setDashNavVisible(show){document.querySelectorAll('.dashNav').forEach(function(b){b.style.display=show?'':'none'})}
      function setAdminNavVisible(show){document.querySelectorAll('.adminNav').forEach(function(b){b.style.display=show?'':'none'})}
      function dashScopeLabel(){
        if(userRole==='admin')return 'Toàn hệ thống';
        var sc=myPerms&&myPerms.scope;
        if(sc==='all')return 'Toàn hệ thống';
        if(sc==='all_stores')return 'Tất cả chi nhánh';
        if(sc==='region1')return 'Khu vực 1';
        if(sc==='region2')return 'Khu vực 2';
        if(sc==='own_branch'||sc==='own_dept')return (myProfile&&myProfile.department)||'Đơn vị của bạn';
        return 'Chưa được cấp phạm vi';
      }
      var dashRows=[];
      function dashAgg(rows){
        var total=rows.length,don3=0,don0=0,sum=0,dist=[0,0,0,0];
        rows.forEach(function(p){var d=Math.min(3,p.lessons_done||0);dist[d]++;if(d>=3)don3++;if(d<=0)don0++;sum+=d/3;});
        return {total:total,avgPct:total?Math.round(sum*100/total):0,done3:don3,done0:don0,dist:dist};
      }
      function dashGroup(rows,keyFn){
        var g={};
        rows.forEach(function(p){var k=keyFn(p);if(!k)return;if(!g[k])g[k]={n:0,sum:0,done3:0};g[k].n++;g[k].sum+=(p.lessons_done||0)/3;if((p.lessons_done||0)>=3)g[k].done3++;});
        return Object.keys(g).sort(function(a,b){return a.localeCompare(b,'vi')}).map(function(k){var x=g[k];return {name:k,n:x.n,pct:Math.round(x.sum*100/x.n),done3:x.done3}});
      }
      function dashDonut(pct){
        var r=52,c=(2*Math.PI*r).toFixed(1),f=(c*pct/100).toFixed(1);
        return '<svg viewBox="0 0 120 120" class="dash-donut" role="img" aria-label="Hoàn thành trung bình '+pct+'%"><circle cx="60" cy="60" r="'+r+'" fill="none" stroke="#f0e3cd" stroke-width="14"/><circle cx="60" cy="60" r="'+r+'" fill="none" stroke="#e84924" stroke-width="14" stroke-linecap="round" stroke-dasharray="'+f+' '+c+'" transform="rotate(-90 60 60)"/><text x="60" y="58" text-anchor="middle" class="dash-donut-num">'+pct+'%</text><text x="60" y="76" text-anchor="middle" class="dash-donut-sub">hoàn thành</text></svg>';
      }
      function dashBarRow(label,sub,pct,unit){
        var click=unit?' dash-bar-click" data-unit="'+escapeHtml(unit)+'" role="button" tabindex="0" title="Bấm để xem danh sách nhân sự':'';
        return '<div class="dash-bar-row'+click+'"><div class="dash-bar-label"><b>'+escapeHtml(label)+'</b><span>'+escapeHtml(sub)+'</span></div><div class="dash-bar"><i style="width:'+pct+'%"></i></div><b class="dash-bar-pct">'+pct+'%</b></div>';
      }
      /* v66 (16/12, Kem chot): bam thanh chi nhanh/phong ban -> bang xep hang
         loc dung don vi do + cuon xuong bang. Quyen xem giu nguyen theo pham
         vi du lieu da tai (QLCN chi thay chi nhanh minh). */
      function wireDashBarClicks(body,unitSelId,pagerKey,renderFn,rowsId){
        if(!body)return;
        body.querySelectorAll('[data-unit]').forEach(function(el){
          function go(){
            var sel=document.getElementById(unitSelId);if(!sel)return;
            sel.value=el.getAttribute('data-unit');
            pagerState[pagerKey].page=1;renderFn();
            var rows=document.getElementById(rowsId);
            if(rows&&rows.scrollIntoView)rows.scrollIntoView({behavior:'smooth',block:'start'});
          }
          el.addEventListener('click',go);
          el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
        });
      }
      async function renderDashboard(){
        var body=document.getElementById('dashBody');
        if(!body)return;
        var scopeEl=document.getElementById('dashScope');
        if(!canViewDashboard()){
          if(scopeEl)scopeEl.textContent='';
          body.innerHTML='<p class="muted-center">Bạn chưa được cấp quyền xem Dashboard. Quản trị viên cấp quyền "Xem tiến độ + Dashboard" trong Bảng phân quyền (Quản trị công cụ).</p>';
          return;
        }
        if(scopeEl)scopeEl.textContent='Phạm vi của bạn: '+dashScopeLabel();
        body.innerHTML='<p class="muted-center">Đang tải Dashboard…</p>';
        try{
          var res=await sb.rpc('get_dashboard_progress');
          if(res.error)throw res.error;
          dashRows=res.data||[];
          var agg=dashAgg(dashRows);
          var stores=dashRows.filter(function(p){return isStoreDept(p.department)});
          var office=dashRows.filter(function(p){return !isStoreDept(p.department)});
          var byBranch=dashGroup(stores,function(p){return p.department});
          var byRegion=dashGroup(stores,function(p){return branchRegion(p.department)});
          var byDept=dashGroup(office,function(p){return p.department});
          var distColors=['#d9dcd4','#f4c65a','#f45b18','#176b61'];
          var distLabels=['Chưa bắt đầu (0/3)','Đang học (1/3)','Đang học (2/3)','Hoàn thành (3/3)'];
          var distBar=agg.dist.map(function(n,i){return n>0?'<i style="width:'+(n*100/Math.max(1,agg.total))+'%;background:'+distColors[i]+'"></i>':''}).join('');
          var distLegend=agg.dist.map(function(n,i){return '<span><i style="background:'+distColors[i]+'"></i>'+distLabels[i]+': <b>'+n+'</b></span>'}).join('');
          var h='';
          h+='<div class="dash-summary"><div class="dash-donut-card">'+dashDonut(agg.avgPct)+'<div><b style="font-size:17px">Tiến độ trung bình</b><p style="margin:6px 0 0;color:var(--muted);font-size:13px;font-weight:600">Trung bình '+agg.avgPct+'% trên '+agg.total+' nhân sự trong phạm vi của bạn.</p></div></div>'
            +'<div class="dash-stat"><b>'+agg.total+'</b><span>Nhân sự trong phạm vi</span><small>Tổng số bài đang mở: 3 (khảo sát · quiz · game)</small></div>'
            +'<div class="dash-stat"><b>'+agg.done3+'</b><span>Đã hoàn thành 3/3</span><small>'+(agg.total?Math.round(agg.done3*100/agg.total):0)+'% nhân sự</small></div>'
            +'<div class="dash-stat"><b>'+agg.done0+'</b><span>Chưa bắt đầu (0/3)</span><small>Cần thúc đẩy hoàn thành</small></div></div>';
          if(byBranch.length){
            h+='<div class="dash-sec"><h3>Tiến độ theo chi nhánh</h3><p>Tỉ lệ hoàn thành trung bình của từng chi nhánh trong phạm vi của bạn.</p>'+byBranch.map(function(b){return dashBarRow(b.name.replace(/^Chi nhánh\s*/,''),b.n+' người · '+b.done3+' hoàn thành',b.pct)}).join('')+'</div>';
          }
          if(byRegion.length>1){
            h+='<div class="dash-sec"><h3>Tiến độ theo khu vực</h3><p>So sánh hai khu vực để xét thi đua.</p>'+byRegion.map(function(b){return dashBarRow('Khu vực '+b.name,b.n+' người · '+b.done3+' hoàn thành',b.pct)}).join('')+'</div>';
          }
          if(byDept.length){
            h+='<div class="dash-sec"><h3>Tiến độ theo phòng ban</h3><p>Tỉ lệ hoàn thành trung bình của từng phòng ban khối Văn phòng trong phạm vi của bạn.</p>'+byDept.map(function(b){return dashBarRow(b.name,b.n+' người · '+b.done3+' hoàn thành',b.pct)}).join('')+'</div>';
          }
          h+='<div class="dash-sec"><h3>Phân bố mức hoàn thành</h3><p>Nhân sự đang ở mức nào trong 3 bài.</p><div class="dash-dist">'+distBar+'</div><div class="dash-legend">'+distLegend+'</div></div>';
          h+='<div class="dash-sec"><h3>Báo cáo từng bộ khảo sát</h3><p>Bấm vào từng thư mục để xem báo cáo chi tiết của bộ đó.</p><div id="dashAnnFolders"><p class="muted-center">Đang tải báo cáo…</p></div><div id="dashAnnDetail"></div></div>';
          h+='<div class="dash-sec"><h3>Báo cáo Lộ trình Laptop</h3><p>Bấm vào từng nhóm để xem báo cáo chi tiết của nhóm đó.</p><div id="dashLaptopFolders"><p class="muted-center">Đang tải báo cáo…</p></div></div>';
          h+='<div class="dash-sec"><h3>Báo cáo Lộ trình chung — 30 ngày hội nhập</h3><p>Bấm vào từng chặng để xem báo cáo chi tiết của chặng đó.</p><div id="dashRoadmapFolders"><p class="muted-center">Đang tải báo cáo…</p></div></div>';
          h+='<div class="dash-sec"><h3>Tiến độ từng nhân sự</h3><p>Tỉ lệ % đã làm được / tổng số bài đã mở (3 bài). Bấm "Tải lại" để cập nhật số liệu mới nhất.</p><div class="dash-tools"><input id="dashSearch" type="search" placeholder="Tìm tên, mã nhân sự…" aria-label="Tìm nhân sự"><select id="dashUnit" aria-label="Lọc đơn vị"><option value="">Tất cả đơn vị</option></select><button class="secondary" id="dashReload" type="button">↻ Tải lại</button></div><div id="dashRows"></div><div id="dashDetail" hidden style="margin-top:16px"></div></div>';
          body.innerHTML=h;
          var unitSel=document.getElementById('dashUnit');
          var units=[];dashRows.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
          units.sort(function(a,b){return a.localeCompare(b,'vi')});
          unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option>'+escapeHtml(u)+'</option>'}).join('');
          document.getElementById('dashSearch').addEventListener('input',function(){pagerState.dash.page=1;renderDashRows()});
          unitSel.addEventListener('change',function(){pagerState.dash.page=1;renderDashRows()});
          document.getElementById('dashReload').addEventListener('click',async function(){await renderDashboard();showToast('Đã tải lại Dashboard')});
          renderDashRows();
          var drBox=document.getElementById('dashRows');
          if(drBox)drBox.addEventListener('click',function(e){
            var b=e.target&&e.target.closest?e.target.closest('[data-dash-detail]'):null;
            if(!b)return;
            renderScopeDetail(b.getAttribute('data-dash-detail'),{boxId:'dashDetail',rows:dashRows,closeId:'dashDetailClose'});
          });
          renderDashAnnFolders();
          renderDashLaptopFolders();
          renderDashRoadmapFolders();
        }catch(e){
          body.innerHTML='<p class="muted-center">Chưa tải được Dashboard. Nếu đây là lần đầu dùng mục này, hãy chạy file SQL v13 (supabase-v13-dashboard-progress.sql) rồi tải lại trang.</p>';
        }
      }
      function renderDashRows(){
        var box=document.getElementById('dashRows');
        if(!box)return;
        var q=(document.getElementById('dashSearch').value||'').toLowerCase();
        var u=document.getElementById('dashUnit').value;
        var rows=dashRows.filter(function(p){
          if(u&&p.department!==u)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        if(!rows.length){box.innerHTML='<p class="muted-center">Không có nhân sự nào trong phạm vi của bạn.</p>';return}
        var canDetail=userRole==='admin'||(myPerms&&myPerms.can_view_details);
        var page=pagerSlice(rows,'dash');
        box.innerHTML='<div class="dash-row dash-row-head"><span>Nhân sự ('+rows.length+')</span><span>Tiến độ</span><span class="xp">Tổng XP</span><span class="dash-last">Hoạt động gần nhất</span><span>Bài làm</span></div>'+page.map(function(p){
          var total=p.lessons_total||3,done=p.lessons_done||0,pct=Math.round(done*100/total);
          var last=p.last_activity?new Date(p.last_activity).toLocaleDateString('vi-VN'):'Chưa học';
          return '<div class="dash-row"><div class="person"><div class="person-dot">'+dotAvatar(null,p.full_name)+'</div><div><strong'+(canDetail?' data-dash-detail="'+p.user_id+'" style="cursor:pointer" title="Xem bài làm"':'')+'>'+escapeHtml(p.full_name||'Học viên')+'</strong><span>'+escapeHtml(p.department||'')+(p.employee_code?' · '+escapeHtml(p.employee_code):'')+(p.position?' · '+escapeHtml(p.position):'')+'</span></div></div><div class="dash-pct"><div class="dash-bar"><i style="width:'+pct+'%"></i></div><b>'+done+'/'+total+' · '+pct+'%</b></div><span class="xp"><b>'+fmt(p.total_xp)+'</b></span><span class="dash-last">'+last+'</span>'+((canDetail&&p.last_activity)?'<span class="dash-detail"><button class="restore-btn" type="button" data-dash-detail="'+p.user_id+'">Xem bài làm</button></span>':'<span class="dash-detail"></span>')+'</div>';
        }).join('')+pagerHTML('dash',rows.length);
      }

      var dashAnnReport=[],dashAnnOpenId=null,annReportAnn=null,annReportDetail=[],annReportInScope=[];
      function dashAnnStatus(a){
        if(!a.is_open)return 'Bản nháp';
        if(a.deadline&&new Date(a.deadline).getTime()<Date.now())return 'Đã hết hạn';
        return 'Đang mở';
      }
      function dashAnnAvgText(a){
        var n=Number(a.scored_count)||0;
        if(!n)return 'Chỉ có câu hỏi ý kiến';
        if(a.avg_score===null||a.avg_score===undefined||a.avg_total===null||a.avg_total===undefined)return 'Chưa có điểm';
        var sc=Number(a.avg_score),tt=Number(a.avg_total);
        if(isNaN(sc)||isNaN(tt))return 'Chưa có điểm';
        return 'Điểm trung bình: '+(Math.round(sc*10)/10)+'/'+(Math.round(tt*10)/10);
      }
      async function renderDashAnnFolders(){
        var box=document.getElementById('dashAnnFolders');
        if(!box)return;
        try{
          var res=await sb.rpc('get_announcement_report');
          if(res.error)throw res.error;
          dashAnnReport=res.data||[];
          if(!dashAnnReport.length){box.innerHTML='<p class="muted-center">Chưa có bộ khảo sát nào đang mở.</p>';return}
          box.innerHTML='<div class="dash-ann-folders">'+dashAnnReport.map(function(a){
            var total=Number(a.in_scope_total)||0,done=Number(a.done_count)||0;
            var pct=total?Math.round(done*100/total):0;
            var dl=a.deadline?fmtDeadlineDate(a.deadline):'Không hạn nộp';
            return '<button type="button" class="dash-ann-folder'+(dashAnnOpenId===a.announcement_id?' open':'')+'" data-ann-folder="'+a.announcement_id+'">'
              +'<span class="dash-ann-folder-icon">📁</span>'
              +'<span class="dash-ann-folder-main"><strong>'+escapeHtml(a.title)+'</strong>'
              +'<span class="dash-ann-folder-meta">'+dashAnnStatus(a)+' · Hạn nộp '+dl+'</span>'
              +'<span class="dash-ann-folder-meta">'+done+'/'+total+' người đã làm · '+pct+'%</span>'
              +'<span class="dash-ann-folder-bar"><i style="width:'+pct+'%"></i></span>'
              +'<span class="dash-ann-folder-meta">'+dashAnnAvgText(a)+'</span></span></button>';
          }).join('')+'</div>';
          box.querySelectorAll('[data-ann-folder]').forEach(function(b){b.addEventListener('click',function(){openAnnReport(b.getAttribute('data-ann-folder'))})});
        }catch(e){
          var _m=(e&&e.message)||'';
          box.innerHTML='<p class="muted-center">Chưa tải được báo cáo từng bộ khảo sát, vui lòng bấm "↻ Tải lại".'+(_m?' Chi tiết kỹ thuật: '+escapeHtml(_m):'')+'</p>';
        }
      }

      /* ===== Báo cáo Lộ trình Laptop (SQL v24 + client v58, Kem chốt 07/12) =====
         Mục "Báo cáo Lộ trình Laptop" trong Dashboard, ngay dưới "Báo cáo từng bộ
         khảo sát": mỗi nhóm 1 thư mục (số liệu trên population) → bấm vào xem bảng
         từng người → bấm tên xem bài làm chi tiết từng câu (tái dùng renderScopeDetail
         + get_user_attempts; đáp án quiz Laptop đã lưu dạng {set:'sqlaptop', picks}).
         Dữ liệu từ RPC get_laptop_progress() (SQL v24) — 1 dòng/người trong phạm vi
         của người xem (cùng logic scope với get_dashboard_progress v21).
         Population (ai HỌC Laptop): Khối Kỹ thuật + QLCN/Phó QLCN. Người XEM là bất
         kỳ ai xem được Dashboard (admin, anh Tâm scope 'all', QLCN own_branch...).
         AM ('Quản lý khu vực') chỉ thuộc người xem, KHÔNG thuộc population. */
      var dashLaptopRows=[],dashLaptopOpenGroup=null;
      function laptopIsInPopulation(p){
        var pos=normPosStr(p&&p.position?String(p.position):'');
        if(pos.indexOf('phan cung')>-1)return false; /* Ky thuat Phan cung khong hoc Laptop (Kem chot 18/12): khong tinh vao ti le */
        if(pos.indexOf('ki thuat')>-1||pos.indexOf('hoc viec')>-1)return true; /* normPosStr doi y->i: 'Ky thuat' thanh 'ki thuat' */
        return pos.indexOf('quan li chi nhanh')>-1||pos.indexOf('pho quan li')>-1;
      }
      function laptopGroupStats(n){
        var i=n-1,pop=dashLaptopRows.filter(laptopIsInPopulation);
        var deck=0,passed=0,scored=0,total=0;
        pop.forEach(function(p){
          if(p.deck_done&&p.deck_done[i])deck++;
          var b=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?Number(p.quiz_best[i]):null;
          if(b!==null){scored++;total+=b;}
          if(p.quiz_passed&&p.quiz_passed[i])passed++;
        });
        return{pop:pop,total:pop.length,deck:deck,passed:passed,scored:scored,avg:scored?Math.round(total/scored*10)/10:null};
      }
      function laptopPersonStatus(p,n){
        var i=n-1;
        var b=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?Number(p.quiz_best[i]):null;
        if(b!==null)return b>=8?'Đạt':'Chưa đạt';
        if(p.deck_done&&p.deck_done[i])return 'Đang học';
        return 'Chưa bắt đầu';
      }
      async function renderDashLaptopFolders(){
        var box=document.getElementById('dashLaptopFolders');
        if(!box||!canViewDashboard())return;
        try{
          var res=await sb.rpc('get_laptop_progress');
          if(res.error)throw res.error;
          dashLaptopRows=res.data||[];
          box.innerHTML='<div class="dash-ann-folders">'+LAPTOP_GROUPS.map(function(g,idx){
            var n=idx+1;
            var open=laptopWeekOpen(g.week);
            var hasContent=laptopGroupDeckSlides(g).slides.length>0;
            var st=laptopGroupStats(n);
            var meta,avgLine='',bar='';
            if(!open)meta='Mở tuần '+g.week+' ('+laptopWeekDate(g.week)+')';
            else if(!hasContent)meta='Đang mở — Nội dung đang được chuẩn bị';
            else{
              meta=st.deck+'/'+st.total+' người đã xem deck · '+st.passed+' người đạt ≥8/10';
              var pct=st.total?Math.round(st.passed*100/st.total):0;
              bar='<span class="dash-ann-folder-bar"><i style="width:'+pct+'%"></i></span>';
              avgLine='<span class="dash-ann-folder-meta">'+(st.avg===null?'Chưa có điểm':'Điểm trung bình: '+st.avg+'/10')+'</span>';
            }
            return '<button type="button" class="dash-ann-folder'+(dashLaptopOpenGroup===n?' open':'')+'" data-laptop-folder="'+n+'">'
              +'<span class="dash-ann-folder-icon">📁</span>'
              +'<span class="dash-ann-folder-main"><strong>'+escapeHtml(g.name)+'</strong>'
              +'<span class="dash-ann-folder-meta">'+meta+'</span>'
              +bar+avgLine+'</span></button>';
          }).join('')+'</div>';
          box.querySelectorAll('[data-laptop-folder]').forEach(function(b){b.addEventListener('click',function(){openLaptopGroup(Number(b.getAttribute('data-laptop-folder')))})});
        }catch(e){
          var _m=(e&&e.message)||'';
          box.innerHTML='<p class="muted-center">Chưa tải được báo cáo Laptop, vui lòng tải lại trang.'+(_m?' Chi tiết kỹ thuật: '+escapeHtml(_m):'')+'</p>';
        }
      }
      /* Bấm thư mục nhóm Laptop → mở màn hình báo cáo riêng, đúng form màn hình
         báo cáo khảo sát (annReport): switchView + cuộn lên đầu, donut + thanh
         theo chi nhánh/phòng ban + phân bố điểm + bảng xếp hạng. Bản inline cũ
         (chi tiết hiện ngay dưới thư mục) bấm không hiện gì trên cả PC lẫn điện
         thoại nên bỏ hẳn từ v59. */
      function openLaptopGroup(n){
        dashLaptopOpenGroup=n;
        document.querySelectorAll('[data-laptop-folder]').forEach(function(b){b.classList.toggle('open',Number(b.getAttribute('data-laptop-folder'))===n)});
        var g=LAPTOP_GROUPS[n-1];
        if(!g)return;
        switchView('laptopReport');
        renderLaptopReport(n);
      }
      function renderLaptopReport(n){
        var body=document.getElementById('laptopReportBody');
        var titleEl=document.getElementById('laptopReportTitle');
        var subEl=document.getElementById('laptopReportSub');
        var personBox=document.getElementById('laptopReportPerson');
        if(personBox)personBox.hidden=true;
        if(!body)return;
        var g=LAPTOP_GROUPS[n-1];
        if(!g){body.innerHTML='<p class="muted-center">Không tìm thấy nhóm này.</p>';return;}
        var st=laptopGroupStats(n);
        if(titleEl)titleEl.textContent=g.name;
        var metaLine=st.deck+'/'+st.total+' người đã xem deck · '+st.passed+' người đạt ≥8/10'+(st.avg===null?'':' · Điểm trung bình: '+st.avg+'/10');
        if(subEl)subEl.textContent=laptopWeekOpen(g.week)?('Mở tuần '+g.week+' · '+metaLine):('Mở tuần '+g.week+' ('+laptopWeekDate(g.week)+')');
        if(!laptopWeekOpen(g.week)){body.innerHTML='<div class="side-card"><h3>'+escapeHtml(g.name)+'</h3><p class="muted-center">Nhóm này mở tuần '+g.week+' ('+laptopWeekDate(g.week)+').</p></div>';return;}
        if(!laptopGroupDeckSlides(g).slides.length){body.innerHTML='<div class="side-card"><h3>'+escapeHtml(g.name)+'</h3><p class="muted-center">Nội dung đang được chuẩn bị.</p></div>';return;}
        var i=n-1;
        var byId={};st.pop.forEach(function(p){byId[p.user_id]=!!(p.quiz_passed&&p.quiz_passed[i]);});
        var stores=st.pop.filter(function(p){return isStoreDept(p.department)});
        var office=st.pop.filter(function(p){return !isStoreDept(p.department)});
        var byBranch=annBranchStats(stores,byId,function(p){return p.department});
        var byDept=annBranchStats(office,byId,function(p){return p.department});
        var topBranch=byBranch.length?byBranch[0]:null;
        var scored=st.pop.filter(function(p){return p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined});
        var bands=annScoreBands(scored.map(function(p){return{score:p.quiz_best[i],total:10};}));
        var pct=st.total?Math.round(st.passed*100/st.total):0;
        var h='';
        h+='<div class="dash-summary"><div class="dash-donut-card">'+dashDonut(pct)+'<div><b style="font-size:17px">Tỉ lệ đạt ≥8/10</b><p style="margin:6px 0 0;color:var(--muted);font-size:13px;font-weight:600">'+st.passed+'/'+st.total+' người đã đạt.</p></div></div>'
          +'<div class="dash-stat"><b>'+(st.avg===null?'—':st.avg+'/10')+'</b><span>Điểm trung bình</span><small>'+scored.length+' bài làm có chấm điểm</small></div>'
          +'<div class="dash-stat"><b>'+(topBranch?escapeHtml(topBranch.name.replace(/^Chi nhánh\s*/,'')):'—')+'</b><span>Chi nhánh dẫn đầu</span><small>'+(topBranch?topBranch.done+'/'+topBranch.n+' người · '+topBranch.pct+'%':'Chưa có chi nhánh nào')+'</small></div>'
          +'<div class="dash-stat"><b>'+st.deck+'/'+st.total+'</b><span>Đã xem deck</span><small>'+(st.total-st.deck)+' người chưa xem</small></div></div>';
        if(byBranch.length){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo chi nhánh</h3><p>Chi nhánh nào làm nhiều nhất — xếp từ cao đến thấp. Bấm vào một chi nhánh để xem danh sách nhân sự.</p>'+byBranch.map(function(b){return dashBarRow(b.name.replace(/^Chi nhánh\s*/,''),b.done+'/'+b.n+' người đã làm',b.pct,b.name)}).join('')+'</div>';
        }
        var byRegion=annBranchStats(stores,byId,function(p){return branchRegion(p.department)});
        if(byRegion.length>1){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo khu vực</h3><p>So sánh hai khu vực để xét thi đua.</p>'+byRegion.map(function(b){return dashBarRow('Khu vực '+b.name,b.done+'/'+b.n+' người đã làm',b.pct)}).join('')+'</div>';
        }
        if(byDept.length){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo phòng ban</h3><p>Khối Văn phòng — xếp từ cao đến thấp. Bấm vào một phòng ban để xem danh sách nhân sự.</p>'+byDept.map(function(b){return dashBarRow(b.name,b.done+'/'+b.n+' người đã làm',b.pct,b.name)}).join('')+'</div>';
        }
        h+='<div class="dash-sec"><h3>Phân bố điểm</h3><p>Tỉ lệ từng mốc điểm trong số '+scored.length+' bài làm có chấm điểm.</p>'+bands.map(function(bd){var p=scored.length?Math.round(bd.n*100/scored.length):0;return dashBarRow(bd.label,bd.n+' người',p)}).join('')+'</div>';
        h+='<div class="dash-sec"><h3>Thứ hạng</h3><p>Xếp từ cao đến thấp theo điểm; cùng điểm thì người làm sớm hơn xếp trước. Người chưa làm ở cuối bảng.</p><div class="dash-tools"><input id="laptopReportSearch" type="search" placeholder="Tìm tên, mã nhân sự…" aria-label="Tìm nhân sự"><select id="laptopReportUnit" aria-label="Lọc đơn vị"><option value="">Tất cả đơn vị</option></select></div><div id="laptopReportRows"></div></div>';
        body.innerHTML=h;
        pagerState.dashLaptop.page=1;
        var units=[];st.pop.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
        units.sort(function(a,b){return a.localeCompare(b,'vi')});
        var unitSel=document.getElementById('laptopReportUnit');
        unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option>'+escapeHtml(u)+'</option>'}).join('');
        document.getElementById('laptopReportSearch').addEventListener('input',function(){pagerState.dashLaptop.page=1;renderDashLaptopGroupRows(n)});
        unitSel.addEventListener('change',function(){pagerState.dashLaptop.page=1;renderDashLaptopGroupRows(n)});
        wireDashBarClicks(body,'laptopReportUnit','dashLaptop',function(){renderDashLaptopGroupRows(n)},'laptopReportRows');
        var rowsBox=document.getElementById('laptopReportRows');
        rowsBox.addEventListener('click',function(e){
          var b=e.target&&e.target.closest?e.target.closest('[data-laptop-detail]'):null;
          if(!b)return;
          renderScopeDetail(b.getAttribute('data-laptop-detail'),{boxId:'laptopReportPerson',rows:dashLaptopRows,closeId:'laptopReportPersonClose'});
        });
        renderDashLaptopGroupRows(n);
      }
      function renderDashLaptopGroupRows(n){
        var box=document.getElementById('laptopReportRows');
        if(!box)return;
        var q=(document.getElementById('laptopReportSearch').value||'').toLowerCase();
        var u=document.getElementById('laptopReportUnit').value;
        var i=n-1;
        var pop=laptopGroupStats(n).pop.filter(function(p){
          if(u&&p.department!==u)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        var done=pop.filter(function(p){return p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined}).sort(function(a,b){
          if(b.quiz_best[i]!==a.quiz_best[i])return b.quiz_best[i]-a.quiz_best[i];
          return new Date(a.last_activity||0).getTime()-new Date(b.last_activity||0).getTime();
        });
        var notDone=pop.filter(function(p){return !(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)});
        var all=done.concat(notDone);
        if(!all.length){box.innerHTML='<p class="muted-center">Không có nhân sự nào trong phạm vi của bạn.</p>';return}
        var canDetail=userRole==='admin'||(myPerms&&myPerms.can_view_details);
        var page=pagerSlice(all,'dashLaptop');
        box.innerHTML='<div class="dash-row dash-row-head"><span>Nhân sự ('+all.length+')</span><span>Đã xem deck</span><span class="xp">Điểm cao nhất</span><span class="dash-last">Trạng thái</span><span>Bài làm</span></div>'+page.map(function(p,idx){
          var globalIdx=(pagerState.dashLaptop.page-1)*pagerState.dashLaptop.size+idx;
          var rank=globalIdx<done.length?String(globalIdx+1):'—';
          var deck=(p.deck_done&&p.deck_done[i])?'✓':'–';
          var b=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?Number(p.quiz_best[i]):null;
          var st=laptopPersonStatus(p,n);
          return '<div class="dash-row"><div class="person"><div class="person-dot">'+rank+'</div><div><strong'+(canDetail?' data-laptop-detail="'+p.user_id+'" style="cursor:pointer" title="Xem bài làm"':'')+'>'+escapeHtml(p.full_name||'Học viên')+'</strong><span>'+escapeHtml(p.department||'')+(p.employee_code?' · '+escapeHtml(p.employee_code):'')+(p.position?' · '+escapeHtml(p.position):'')+'</span></div></div><div class="dash-pct"><b>'+deck+'</b></div><span class="xp"><b>'+(b===null?'—':b+'/10')+'</b></span><span class="dash-last">'+st+'</span>'+((canDetail&&(b!==null||deck==='✓'))?'<span class="dash-detail"><button class="restore-btn" type="button" data-laptop-detail="'+p.user_id+'">Xem bài làm</button></span>':'<span class="dash-detail"></span>')+'</div>';
        }).join('')+pagerHTML('dashLaptop',all.length);
      }
      /* ===== Báo cáo Lộ trình chung — 30 ngày hội nhập (SQL v25 + client v62, sếp muốn thể hiện, Kem báo 10/12) =====
         Mục "Báo cáo Lộ trình chung — 30 ngày hội nhập" trong Dashboard, ngay dưới
         "Báo cáo Lộ trình Laptop": mỗi chặng 1 thư mục (số liệu trên population) →
         bấm vào xem bảng từng người → bấm tên xem bài làm chi tiết từng câu (tái dùng
         renderScopeDetail + get_user_attempts). Đúng form 2 mục kia (annReport,
         laptopReport): màn hình báo cáo riêng, donut + thanh chi nhánh/khu vực/
         phòng ban + phân bố điểm + bảng xếp hạng.
         Dữ liệu từ RPC get_roadmap_progress() (SQL v25) — 1 dòng/người trong phạm vi
         của người xem (cùng logic scope với get_dashboard_progress v21).
         Chặng 1–2 tính toàn thể (Cửa hàng + Văn phòng đều học, chung lesson_id);
         Chặng 3–5 chỉ tính Khối Cửa hàng (Văn phòng có Chặng 3–4 riêng, xong bằng
         xem deck, không có quiz — chưa có trong bản này).
         Chặng 3: "hoàn thành" = lesson 'phuc-loi' completed HOẶC quiz ≥8 (để nhân sự
         Kỹ thuật xong bằng xem deck vẫn tính); Chặng 4: điểm = quiz 4C, 2 game chưa
         tính trong bảng này. */
      var ROADMAP_STAGES=[
        {name:'Chặng 1 — Chào mừng đến với FASTCARE',note:'Toàn thể nhân sự'},
        {name:'Chặng 2 — Quy định - Nội quy',note:'Toàn thể nhân sự'},
        {name:'Chặng 3 — Chính sách - Phúc lợi',note:'Khối Cửa hàng'},
        {name:'Chặng 4 — Quy tắc 4C',note:'Khối Cửa hàng · chưa tính 2 game'},
        {name:'Chặng 5 — 12 Không',note:'Khối Cửa hàng'}
      ];
      var dashRoadmapRows=[],dashRoadmapOpenStage=null;
      function roadmapStagePop(n){
        if(n<=2)return dashRoadmapRows.slice();
        return dashRoadmapRows.filter(function(p){return isStoreDept(p.department)});
      }
      function roadmapStageStats(n){
        var i=n-1,pop=roadmapStagePop(n);
        var passed=0,scored=0,total=0;
        pop.forEach(function(p){
          if(p.stage_done&&p.stage_done[i])passed++;
          var b=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?Number(p.quiz_best[i]):null;
          if(b!==null){scored++;total+=b;}
        });
        return{pop:pop,total:pop.length,passed:passed,scored:scored,avg:scored?Math.round(total/scored*10)/10:null};
      }
      function roadmapPersonStatus(p,n){
        var i=n-1;
        var b=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?Number(p.quiz_best[i]):null;
        if(b!==null)return b>=8?'Đạt':'Chưa đạt';
        if(p.stage_done&&p.stage_done[i])return 'Đã hoàn thành';
        return 'Chưa bắt đầu';
      }
      async function renderDashRoadmapFolders(){
        var box=document.getElementById('dashRoadmapFolders');
        if(!box||!canViewDashboard())return;
        try{
          var res=await sb.rpc('get_roadmap_progress');
          if(res.error)throw res.error;
          dashRoadmapRows=res.data||[];
          box.innerHTML='<div class="dash-ann-folders">'+ROADMAP_STAGES.map(function(g,idx){
            var n=idx+1;
            var st=roadmapStageStats(n);
            var pct=st.total?Math.round(st.passed*100/st.total):0;
            return '<button type="button" class="dash-ann-folder'+(dashRoadmapOpenStage===n?' open':'')+'" data-roadmap-folder="'+n+'">'
              +'<span class="dash-ann-folder-icon">📁</span>'
              +'<span class="dash-ann-folder-main"><strong>'+escapeHtml(g.name)+'</strong>'
              +'<span class="dash-ann-folder-meta">'+g.note+' · '+st.passed+'/'+st.total+' người đã hoàn thành</span>'
              +'<span class="dash-ann-folder-bar"><i style="width:'+pct+'%"></i></span>'
              +'<span class="dash-ann-folder-meta">'+(st.avg===null?'Chưa có điểm':'Điểm trung bình: '+st.avg+'/10')+'</span>'
              +'</span></button>';
          }).join('')+'</div>';
          box.querySelectorAll('[data-roadmap-folder]').forEach(function(b){b.addEventListener('click',function(){openRoadmapStage(Number(b.getAttribute('data-roadmap-folder')))})});
        }catch(e){
          var _m=(e&&e.message)||'';
          box.innerHTML='<p class="muted-center">Chưa tải được báo cáo Lộ trình chung, vui lòng tải lại trang.'+(_m?' Chi tiết kỹ thuật: '+escapeHtml(_m):'')+'</p>';
        }
      }
      function openRoadmapStage(n){
        dashRoadmapOpenStage=n;
        document.querySelectorAll('[data-roadmap-folder]').forEach(function(b){b.classList.toggle('open',Number(b.getAttribute('data-roadmap-folder'))===n)});
        var g=ROADMAP_STAGES[n-1];
        if(!g)return;
        switchView('roadmapReport');
        renderRoadmapReport(n);
      }
      function renderRoadmapReport(n){
        var body=document.getElementById('roadmapReportBody');
        var titleEl=document.getElementById('roadmapReportTitle');
        var subEl=document.getElementById('roadmapReportSub');
        var personBox=document.getElementById('roadmapReportPerson');
        if(personBox)personBox.hidden=true;
        if(!body)return;
        var g=ROADMAP_STAGES[n-1];
        if(!g){body.innerHTML='<p class="muted-center">Không tìm thấy chặng này.</p>';return;}
        var st=roadmapStageStats(n);
        if(titleEl)titleEl.textContent=g.name;
        var metaLine=st.passed+'/'+st.total+' người đã hoàn thành'+(st.avg===null?'':' · Điểm trung bình: '+st.avg+'/10');
        if(subEl)subEl.textContent=g.note+' · '+metaLine;
        var i=n-1;
        var byId={};st.pop.forEach(function(p){byId[p.user_id]=!!(p.stage_done&&p.stage_done[i]);});
        var stores=st.pop.filter(function(p){return isStoreDept(p.department)});
        var office=st.pop.filter(function(p){return !isStoreDept(p.department)});
        var byBranch=annBranchStats(stores,byId,function(p){return p.department});
        var byDept=annBranchStats(office,byId,function(p){return p.department});
        var topBranch=byBranch.length?byBranch[0]:null;
        var scored=st.pop.filter(function(p){return p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined});
        var bands=annScoreBands(scored.map(function(p){return{score:p.quiz_best[i],total:10};}));
        var pct=st.total?Math.round(st.passed*100/st.total):0;
        var h='';
        h+='<div class="dash-summary"><div class="dash-donut-card">'+dashDonut(pct)+'<div><b style="font-size:17px">Tỉ lệ hoàn thành</b><p style="margin:6px 0 0;color:var(--muted);font-size:13px;font-weight:600">'+st.passed+'/'+st.total+' người đã hoàn thành chặng.</p></div></div>'
          +'<div class="dash-stat"><b>'+(st.avg===null?'—':st.avg+'/10')+'</b><span>Điểm trung bình</span><small>'+scored.length+' bài làm có chấm điểm</small></div>'
          +'<div class="dash-stat"><b>'+(topBranch?escapeHtml(topBranch.name.replace(/^Chi nhánh\s*/,'')):'—')+'</b><span>Chi nhánh dẫn đầu</span><small>'+(topBranch?topBranch.done+'/'+topBranch.n+' người · '+topBranch.pct+'%':'Chưa có chi nhánh nào')+'</small></div>'
          +'<div class="dash-stat"><b>'+st.passed+'/'+st.total+'</b><span>Đã hoàn thành</span><small>'+(st.total-st.passed)+' người chưa xong</small></div></div>';
        if(byBranch.length){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo chi nhánh</h3><p>Chi nhánh nào làm nhiều nhất — xếp từ cao đến thấp. Bấm vào một chi nhánh để xem danh sách nhân sự.</p>'+byBranch.map(function(b){return dashBarRow(b.name.replace(/^Chi nhánh\s*/,''),b.done+'/'+b.n+' người đã làm',b.pct,b.name)}).join('')+'</div>';
        }
        var byRegion=annBranchStats(stores,byId,function(p){return branchRegion(p.department)});
        if(byRegion.length>1){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo khu vực</h3><p>So sánh hai khu vực để xét thi đua.</p>'+byRegion.map(function(b){return dashBarRow('Khu vực '+b.name,b.done+'/'+b.n+' người đã làm',b.pct)}).join('')+'</div>';
        }
        if(byDept.length){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo phòng ban</h3><p>Khối Văn phòng — xếp từ cao đến thấp. Bấm vào một phòng ban để xem danh sách nhân sự.</p>'+byDept.map(function(b){return dashBarRow(b.name,b.done+'/'+b.n+' người đã làm',b.pct,b.name)}).join('')+'</div>';
        }
        h+='<div class="dash-sec"><h3>Phân bố điểm</h3><p>Tỉ lệ từng mốc điểm trong số '+scored.length+' bài làm có chấm điểm.</p>'+bands.map(function(bd){var p=scored.length?Math.round(bd.n*100/scored.length):0;return dashBarRow(bd.label,bd.n+' người',p)}).join('')+'</div>';
        h+='<div class="dash-sec"><h3>Thứ hạng</h3><p>Xếp từ cao đến thấp theo điểm; cùng điểm thì người làm sớm hơn xếp trước. Người chưa làm ở cuối bảng.</p><div class="dash-tools"><input id="roadmapReportSearch" type="search" placeholder="Tìm tên, mã nhân sự…" aria-label="Tìm nhân sự"><select id="roadmapReportUnit" aria-label="Lọc đơn vị"><option value="">Tất cả đơn vị</option></select></div><div id="roadmapReportRows"></div></div>';
        body.innerHTML=h;
        pagerState.dashRoadmap.page=1;
        var units=[];st.pop.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
        units.sort(function(a,b){return a.localeCompare(b,'vi')});
        var unitSel=document.getElementById('roadmapReportUnit');
        unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option>'+escapeHtml(u)+'</option>'}).join('');
        document.getElementById('roadmapReportSearch').addEventListener('input',function(){pagerState.dashRoadmap.page=1;renderDashRoadmapStageRows(n)});
        unitSel.addEventListener('change',function(){pagerState.dashRoadmap.page=1;renderDashRoadmapStageRows(n)});
        wireDashBarClicks(body,'roadmapReportUnit','dashRoadmap',function(){renderDashRoadmapStageRows(n)},'roadmapReportRows');
        var rowsBox=document.getElementById('roadmapReportRows');
        rowsBox.addEventListener('click',function(e){
          var b=e.target&&e.target.closest?e.target.closest('[data-roadmap-detail]'):null;
          if(!b)return;
          renderScopeDetail(b.getAttribute('data-roadmap-detail'),{boxId:'roadmapReportPerson',rows:dashRoadmapRows,closeId:'roadmapReportPersonClose'});
        });
        renderDashRoadmapStageRows(n);
      }
      function renderDashRoadmapStageRows(n){
        var box=document.getElementById('roadmapReportRows');
        if(!box)return;
        var q=(document.getElementById('roadmapReportSearch').value||'').toLowerCase();
        var u=document.getElementById('roadmapReportUnit').value;
        var i=n-1;
        var pop=roadmapStageStats(n).pop.filter(function(p){
          if(u&&p.department!==u)return false;
          if(q&&(p.full_name||'').toLowerCase().indexOf(q)<0&&(p.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        });
        var done=pop.filter(function(p){return p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined}).sort(function(a,b){
          if(b.quiz_best[i]!==a.quiz_best[i])return b.quiz_best[i]-a.quiz_best[i];
          return new Date(a.last_activity||0).getTime()-new Date(b.last_activity||0).getTime();
        });
        var notDone=pop.filter(function(p){return !(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)});
        var all=done.concat(notDone);
        if(!all.length){box.innerHTML='<p class="muted-center">Không có nhân sự nào trong phạm vi của bạn.</p>';return}
        var canDetail=userRole==='admin'||(myPerms&&myPerms.can_view_details);
        var page=pagerSlice(all,'dashRoadmap');
        box.innerHTML='<div class="dash-row dash-row-head"><span>Nhân sự ('+all.length+')</span><span>Đã làm bài</span><span class="xp">Điểm cao nhất</span><span class="dash-last">Trạng thái</span><span>Bài làm</span></div>'+page.map(function(p,idx){
          var globalIdx=(pagerState.dashRoadmap.page-1)*pagerState.dashRoadmap.size+idx;
          var rank=globalIdx<done.length?String(globalIdx+1):'—';
          var did=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?'✓':'–';
          var b=(p.quiz_best&&p.quiz_best[i]!==null&&p.quiz_best[i]!==undefined)?Number(p.quiz_best[i]):null;
          var st=roadmapPersonStatus(p,n);
          return '<div class="dash-row"><div class="person"><div class="person-dot">'+rank+'</div><div><strong'+(canDetail?' data-roadmap-detail="'+p.user_id+'" style="cursor:pointer" title="Xem bài làm"':'')+'>'+escapeHtml(p.full_name||'Học viên')+'</strong><span>'+escapeHtml(p.department||'')+(p.employee_code?' · '+escapeHtml(p.employee_code):'')+(p.position?' · '+escapeHtml(p.position):'')+'</span></div></div><div class="dash-pct"><b>'+did+'</b></div><span class="xp"><b>'+(b===null?'—':b+'/10')+'</b></span><span class="dash-last">'+st+'</span>'+((canDetail&&(b!==null||(p.stage_done&&p.stage_done[i])))?'<span class="dash-detail"><button class="restore-btn" type="button" data-roadmap-detail="'+p.user_id+'">Xem bài làm</button></span>':'<span class="dash-detail"></span>')+'</div>';
        }).join('')+pagerHTML('dashRoadmap',all.length);
      }
      function annBranchStats(inScope,detailById,keyFn){
        var g={};
        inScope.forEach(function(p){var k=keyFn(p);if(!k)return;if(!g[k])g[k]={name:k,n:0,done:0};g[k].n++;if(detailById[p.user_id])g[k].done++;});
        return Object.keys(g).map(function(k){var x=g[k];x.pct=x.n?Math.round(x.done*100/x.n):0;return x}).sort(function(a,b){return b.pct-a.pct||b.done-a.done||a.name.localeCompare(b.name,'vi')});
      }
      function annScoreBands(detailRows){
        var bands=[
          {label:'Dưới 50%',min:0,max:50,n:0},
          {label:'50–69%',min:50,max:70,n:0},
          {label:'70–89%',min:70,max:90,n:0},
          {label:'90–100%',min:90,max:101,n:0}
        ];
        detailRows.forEach(function(r){
          if(!r.total||r.total<=0)return;
          var pct=r.score*100/r.total;
          for(var i=0;i<bands.length;i++){if(pct>=bands[i].min&&pct<bands[i].max){bands[i].n++;break}}
        });
        return bands;
      }
      function annRankRows(detailRows,inScope){
        var byId={};detailRows.forEach(function(r){byId[r.user_id]=r});
        var done=detailRows.slice().sort(function(a,b){
          if(b.score!==a.score)return b.score-a.score;
          return new Date(a.updated_at).getTime()-new Date(b.updated_at).getTime();
        });
        var notDone=inScope.filter(function(p){return !byId[p.user_id]}).map(function(p){return{user_id:p.user_id,full_name:p.full_name,department:p.department,employee_code:p.employee_code,score:null,total:null,xp_earned:null,updated_at:null}});
        notDone.sort(function(a,b){return String(a.full_name||'').localeCompare(String(b.full_name||''),'vi')});
        return{done:done,notDone:notDone};
      }
      async function openAnnReport(annId){
        var ann=null;dashAnnReport.forEach(function(a){if(a.announcement_id===annId)ann=a});
        if(!ann)return;
        dashAnnOpenId=annId;
        document.querySelectorAll('[data-ann-folder]').forEach(function(b){b.classList.toggle('open',b.getAttribute('data-ann-folder')===annId)});
        var body=document.getElementById('annReportBody');
        if(body)body.innerHTML='<p class="muted-center">Đang tải báo cáo…</p>';
        switchView('annReport');
        try{
          var res=await sb.rpc('get_announcement_detail',{p_announcement_id:annId});
          if(res.error)throw res.error;
          annReportAnn=ann;annReportDetail=res.data||[];annReportInScope=(dashRows||[]).slice();
          pagerState.dashAnn.page=1;
          renderAnnReport();
        }catch(e){
          var _m=(e&&e.message)||'';
          if(body)body.innerHTML='<p class="muted-center">Chưa tải được báo cáo chi tiết, vui lòng thử lại.'+(_m?' Chi tiết kỹ thuật: '+escapeHtml(_m):'')+'</p>';
        }
      }
      function renderAnnReport(){
        var body=document.getElementById('annReportBody');
        var titleEl=document.getElementById('annReportTitle');
        var subEl=document.getElementById('annReportSub');
        if(!body||!annReportAnn)return;
        var ann=annReportAnn,detail=annReportDetail,inScope=annReportInScope;
        var total=Number(ann.in_scope_total)||0,done=Number(ann.done_count)||0;
        var pct=total?Math.round(done*100/total):0;
        var dl=ann.deadline?fmtDeadlineDate(ann.deadline):'Không hạn nộp';
        if(titleEl)titleEl.textContent=ann.title;
        if(subEl)subEl.textContent=dashAnnStatus(ann)+' · Hạn nộp '+dl+' · '+dashAnnAvgText(ann);
        var byId={};detail.forEach(function(r){byId[r.user_id]=r});
        var stores=inScope.filter(function(p){return isStoreDept(p.department)});
        var office=inScope.filter(function(p){return !isStoreDept(p.department)});
        var byBranch=annBranchStats(stores,byId,function(p){return p.department});
        var byDept=annBranchStats(office,byId,function(p){return p.department});
        var topBranch=byBranch.length?byBranch[0]:null;
        var bands=annScoreBands(detail);
        var scoredN=detail.filter(function(r){return r.total>0}).length;
        var avgBig,avgSmall;
        if(!scoredN){avgBig='—';avgSmall='Chỉ có câu hỏi ý kiến'}
        else{avgBig=(Math.round(Number(ann.avg_score)*10)/10)+'/'+(Math.round(Number(ann.avg_total)*10)/10);avgSmall=scoredN+' bài làm có chấm điểm'}
        var h='';
        h+='<div class="dash-summary"><div class="dash-donut-card">'+dashDonut(pct)+'<div><b style="font-size:17px">Tỉ lệ hoàn thành</b><p style="margin:6px 0 0;color:var(--muted);font-size:13px;font-weight:600">'+done+'/'+total+' người đã làm bộ này.</p></div></div>'
          +'<div class="dash-stat"><b>'+avgBig+'</b><span>Điểm trung bình</span><small>'+avgSmall+'</small></div>'
          +'<div class="dash-stat"><b>'+(topBranch?escapeHtml(topBranch.name.replace(/^Chi nhánh\s*/,'')):'—')+'</b><span>Chi nhánh dẫn đầu</span><small>'+(topBranch?topBranch.done+'/'+topBranch.n+' người · '+topBranch.pct+'%':'Chưa có chi nhánh nào')+'</small></div>'
          +'<div class="dash-stat"><b>'+done+'/'+total+'</b><span>Đã làm / Trong phạm vi</span><small>'+(total-done)+' người chưa làm</small></div></div>';
        if(byBranch.length){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo chi nhánh</h3><p>Chi nhánh nào làm nhiều nhất — xếp từ cao đến thấp. Bấm vào một chi nhánh để xem danh sách nhân sự.</p>'+byBranch.map(function(b){return dashBarRow(b.name.replace(/^Chi nhánh\s*/,''),b.done+'/'+b.n+' người đã làm',b.pct,b.name)}).join('')+'</div>';
        }
        if(byDept.length){
          h+='<div class="dash-sec"><h3>Tỉ lệ hoàn thành theo phòng ban</h3><p>Khối Văn phòng — xếp từ cao đến thấp. Bấm vào một phòng ban để xem danh sách nhân sự.</p>'+byDept.map(function(b){return dashBarRow(b.name,b.done+'/'+b.n+' người đã làm',b.pct,b.name)}).join('')+'</div>';
        }
        h+='<div class="dash-sec"><h3>Phân bố điểm</h3><p>Tỉ lệ từng mốc điểm trong số '+scoredN+' bài làm có chấm điểm.</p>'+bands.map(function(bd){var p=scoredN?Math.round(bd.n*100/scoredN):0;return dashBarRow(bd.label,bd.n+' người',p)}).join('')+'</div>';
        h+='<div class="dash-sec"><h3>Thứ hạng</h3><p>Xếp từ cao đến thấp theo điểm; cùng điểm thì người làm sớm hơn xếp trước. Người chưa làm ở cuối bảng.</p><div class="dash-tools"><input id="annReportSearch" type="search" placeholder="Tìm tên, mã nhân sự…" aria-label="Tìm nhân sự"><select id="annReportUnit" aria-label="Lọc đơn vị"><option value="">Tất cả đơn vị</option></select></div><div id="annReportRows"></div></div>';
        body.innerHTML=h;
        var units=[];inScope.forEach(function(p){if(p.department&&units.indexOf(p.department)<0)units.push(p.department)});
        units.sort(function(a,b){return a.localeCompare(b,'vi')});
        var unitSel=document.getElementById('annReportUnit');
        unitSel.innerHTML='<option value="">Tất cả đơn vị</option>'+units.map(function(u){return '<option>'+escapeHtml(u)+'</option>'}).join('');
        document.getElementById('annReportSearch').addEventListener('input',function(){pagerState.dashAnn.page=1;renderAnnReportRows()});
        unitSel.addEventListener('change',function(){pagerState.dashAnn.page=1;renderAnnReportRows()});
        wireDashBarClicks(body,'annReportUnit','dashAnn',renderAnnReportRows,'annReportRows');
        renderAnnReportRows();
      }
      function renderAnnReportRows(){
        var box=document.getElementById('annReportRows');
        if(!box||!annReportAnn)return;
        var ranked=annRankRows(annReportDetail,annReportInScope);
        var qEl=document.getElementById('annReportSearch'),uEl=document.getElementById('annReportUnit');
        var q=qEl?(qEl.value||'').toLowerCase():'',u=uEl?uEl.value:'';
        function annRowOk(r){
          if(u&&r.department!==u)return false;
          if(q&&(r.full_name||'').toLowerCase().indexOf(q)<0&&(r.employee_code||'').toLowerCase().indexOf(q)<0)return false;
          return true;
        }
        var all=ranked.done.filter(annRowOk).concat(ranked.notDone.filter(annRowOk));
        var page=pagerSlice(all,'dashAnn');
        var h='';
        if(!all.length){h='<p class="muted-center">Không có nhân sự nào trong phạm vi của bạn.</p>'}
        else{
          h+='<div class="dash-row dash-row-head"><span>Nhân sự ('+all.length+')</span><span>Điểm</span><span class="xp">XP</span><span class="dash-last">Làm lúc</span></div>'
            +page.map(function(r,idx){
              var globalIdx=(pagerState.dashAnn.page-1)*pagerState.dashAnn.size+idx;
              var rank=globalIdx<ranked.done.length?String(globalIdx+1):'—';
              var score=(r.score===null||r.score===undefined)?'Chưa làm':(r.score+'/'+r.total);
              var xp=(r.xp_earned===null||r.xp_earned===undefined)?'—':fmt(r.xp_earned);
              var when=r.updated_at?new Date(r.updated_at).toLocaleDateString('vi-VN'):'—';
              return '<div class="dash-row"><div class="person"><div class="person-dot">'+rank+'</div><div><strong>'+escapeHtml(r.full_name||'Học viên')+'</strong><span>'+escapeHtml(r.department||'')+(r.employee_code?' · '+escapeHtml(r.employee_code):'')+'</span></div></div><div class="dash-pct"><b>'+score+'</b></div><span class="xp"><b>'+xp+'</b></span><span class="dash-last">'+when+'</span></div>';
            }).join('')+pagerHTML('dashAnn',all.length);
        }
        box.innerHTML=h;
      }

      function openAdminView(){
        var canStudents=canModerate();
        var canTools=userRole==='admin'||(myPerms&&myPerms.can_view_progress);
        var sb1=document.getElementById('adminTabStudentsBtn'),tb=document.getElementById('adminTabToolsBtn'),bar=document.getElementById('adminTabs');
        if(sb1)sb1.style.display=canStudents?'':'none';
        if(tb)tb.style.display=canTools?'':'none';
        if(bar)bar.style.display=(canStudents&&canTools)?'':'none';
        switchAdminTab(canStudents?'students':'tools');
      }
      async function handleSession(session){
        if(IS_RECOVERY){showNewPassForm();return}
        var _uid=session&&session.user?session.user.id:null;
        if(lastUid!==null&&_uid!==lastUid){location.reload();return}
        if(_uid)lastUid=_uid;
        if(session&&session.user){
          currentUser=session.user;
          unlockApp();
          var profile=await fetchMyProfile();
          await loadMyPerms();
          await loadLessonSettings();
          await loadAnnouncements();
          applyProfileToUI(profile);
          if(profile&&profile.role!=='admin'&&profile.is_rejected===true){
            showRejected();return;
          }
          hideRejected();
          if(profile&&profile.role!=='admin'&&profile.is_approved===false){
            showPending();return;
          }
          hidePending();
          refreshMyStats();
          renderRanking('individual');
          if(canModerate()){renderAdmin();var _n=await renderPendingApprovals();if(_n>0)showToast('Có '+_n+' tài khoản đang chờ bạn duyệt');if(userRole==='admin'){renderPermissions();renderDirectory()}}
        }else{
          hideRejected();hidePending();lockApp();
        }
      }
      function initAuth(){
        if(!window.supabase){setAuthError('Không tải được thư viện đăng nhập, vui lòng kiểm tra mạng rồi tải lại trang.');return}
        sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
        var tabs=document.querySelectorAll('[data-authmode]');
        tabs.forEach(function(t){t.addEventListener('click',function(){
          tabs.forEach(function(x){x.classList.remove('active')});t.classList.add('active');
          var mode=t.getAttribute('data-authmode');
          document.getElementById('loginForm').hidden=mode!=='login';
          document.getElementById('signupForm').hidden=mode!=='signup';
          setAuthError('');
        })});
        var loginEmailEl=document.getElementById('loginEmail');
        loginEmailEl.addEventListener('input',function(){
          var w=document.getElementById('loginPassWrap');
          if(w&&!w.hidden){w.hidden=true;document.getElementById('loginPassword').value='';document.getElementById('loginHint').textContent='Tài khoản do FASTCARE cấp: chỉ cần nhập email là vào học ngay, không cần mật khẩu.';document.getElementById('loginBtn').textContent='Vào học ngay'}
        });
        document.getElementById('loginForm').addEventListener('submit',async function(e){
          e.preventDefault();setAuthError('');
          var btn=document.getElementById('loginBtn');var wrap=document.getElementById('loginPassWrap');
          var email=loginEmailEl.value.trim();btn.disabled=true;
          if(!wrap){
            btn.textContent='Đang đăng nhập…';
            try{
              var ro=await sb.auth.signInWithPassword({email:email,password:document.getElementById('loginPassword').value});
              if(ro.error)throw ro.error;
            }catch(err){setAuthError(authMsg(err))}
            btn.disabled=false;btn.textContent='Đăng nhập';
            return;
          }
          try{
            if(wrap.hidden){
              btn.textContent='Đang vào…';
              var r=await sb.auth.signInWithPassword({email:email,password:TECH_PWD});
              if(r.error){
                wrap.hidden=false;
                document.getElementById('loginHint').textContent='Tài khoản này dùng mật khẩu riêng — nhập mật khẩu của bạn để tiếp tục.';
                btn.disabled=false;btn.textContent='Đăng nhập';
                document.getElementById('loginPassword').focus();
                return;
              }
            }else{
              btn.textContent='Đang đăng nhập…';
              var r2=await sb.auth.signInWithPassword({email:email,password:document.getElementById('loginPassword').value});
              if(r2.error)throw r2.error;
            }
          }catch(err){setAuthError(authMsg(err))}
          btn.disabled=false;btn.textContent=wrap.hidden?'Vào học ngay':'Đăng nhập';
        });
        var forgotLink=document.getElementById('forgotPwLink');
        if(forgotLink){forgotLink.addEventListener('click',function(){
          setAuthError('');
          var tabs=document.querySelectorAll('[data-authmode]');tabs.forEach(function(x){x.classList.remove('active')});
          document.getElementById('loginForm').hidden=true;
          document.getElementById('signupForm').hidden=true;
          var rf=document.getElementById('resetForm');if(rf){rf.hidden=false;var re=document.getElementById('resetEmail');if(re){re.value=loginEmailEl.value.trim();re.focus();}}
        });}
        var resetBack=document.getElementById('resetBackLink');
        if(resetBack){resetBack.addEventListener('click',function(){
          setAuthError('');
          document.getElementById('resetForm').hidden=true;
          document.getElementById('loginForm').hidden=false;
          var tabs=document.querySelectorAll('[data-authmode]');tabs.forEach(function(x){x.classList.toggle('active',x.getAttribute('data-authmode')==='login')});
        });}
        var resetForm=document.getElementById('resetForm');
        if(resetForm){resetForm.addEventListener('submit',async function(e){
          e.preventDefault();setAuthError('');
          var em=document.getElementById('resetEmail').value.trim();
          var btn=document.getElementById('resetBtn');btn.disabled=true;btn.textContent='Đang gửi…';
          try{
            var rr=await sb.auth.resetPasswordForEmail(em,{redirectTo:'https://ngleanhthu832001-dotcom.github.io/fastcare-e-learning/'});
            if(rr.error)throw rr.error;
            var rm=document.getElementById('resetMsg');if(rm)rm.textContent='Nếu email này có tài khoản trên web, bạn sẽ nhận được mail đặt lại mật khẩu trong vài phút. Kiểm tra cả hộp thư rác nhé.';
          }catch(err){setAuthError(authMsg(err))}
          btn.disabled=false;btn.textContent='Gửi mail đặt lại mật khẩu';
        });}
        var newPassForm=document.getElementById('newPassForm');
        if(newPassForm){newPassForm.addEventListener('submit',async function(e){
          e.preventDefault();setAuthError('');
          var p1=document.getElementById('newPassword').value;
          var p2=document.getElementById('newPassword2').value;
          if(p1.length<6){setAuthError('Mật khẩu mới cần ít nhất 6 ký tự.');return}
          if(p1!==p2){setAuthError('Hai lần nhập mật khẩu mới chưa khớp.');return}
          var btn=document.getElementById('newPassBtn');btn.disabled=true;btn.textContent='Đang đổi…';
          try{
            var uu=await sb.auth.updateUser({password:p1});
            if(uu.error)throw uu.error;
            IS_RECOVERY=false;
            try{history.replaceState(null,'',location.pathname+location.search)}catch(_e){}
            var _em=(uu.data&&uu.data.user&&uu.data.user.email)||'';
            try{await sb.auth.signOut()}catch(_e){}
            showLoginAfterReset(_em);
          }catch(err){setAuthError(authMsg(err));btn.disabled=false;btn.textContent='Đặt mật khẩu mới';}
        });}
        document.getElementById('signupForm').addEventListener('submit',async function(e){
          e.preventDefault();setAuthError('');
          var btn=document.getElementById('signupBtn');btn.disabled=true;btn.textContent='Đang tạo…';
          try{
            var r=await sb.auth.signUp({email:document.getElementById('signupEmail').value.trim(),password:document.getElementById('signupPassword').value,options:{data:{full_name:document.getElementById('signupName').value.trim()}}});
            if(r.error)throw r.error;
            if(r.data&&!r.data.session){setAuthError('Vui lòng kiểm tra email để xác nhận tài khoản.')}
            try{
              var _nm=document.getElementById('signupName').value.trim();
              var _em=document.getElementById('signupEmail').value.trim();
              fetch('https://formsubmit.co/ajax/ngleanhthu832001@gmail.com',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({_subject:'[FASTCARE E-learning] Tai khoan moi can duyet',name:_nm,email:_em,message:'Nhan su "'+_nm+'" ('+_em+') vua dang ky tai khoan luc '+new Date().toLocaleString('vi-VN')+'. Vui long vao muc Quan tri tren web de duyet.'})}).catch(function(){});
            }catch(_e){}
          }catch(err){setAuthError(authMsg(err))}
          btn.disabled=false;btn.textContent='Tạo tài khoản';
        });
        document.getElementById('logoutBtn').addEventListener('click',async function(){try{await sb.auth.signOut()}catch(e){lockApp()}});
        var avBtn=document.getElementById('avatarMenuBtn'),avMenu=document.getElementById('avatarMenu');
        if(avBtn&&avMenu){
          avBtn.addEventListener('click',function(e){e.stopPropagation();var o=avMenu.hidden;avMenu.hidden=!o;avBtn.setAttribute('aria-expanded',String(o));});
          document.addEventListener('click',function(e){if(!avMenu.hidden&&!avMenu.contains(e.target)&&!avBtn.contains(e.target)){avMenu.hidden=true;avBtn.setAttribute('aria-expanded','false');}});
          document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!avMenu.hidden){avMenu.hidden=true;avBtn.setAttribute('aria-expanded','false');}});
          var amp=document.getElementById('avatarMenuProfile');if(amp)amp.addEventListener('click',function(){avMenu.hidden=true;avBtn.setAttribute('aria-expanded','false');openProfile();});
          var aml=document.getElementById('avatarMenuLogout');if(aml)aml.addEventListener('click',async function(){avMenu.hidden=true;avBtn.setAttribute('aria-expanded','false');try{await sb.auth.signOut()}catch(e){lockApp()}});
        }
        document.getElementById('pendingLogout').addEventListener('click',async function(){hidePending();try{await sb.auth.signOut()}catch(e){lockApp()}});
        document.getElementById('rejectedLogout').addEventListener('click',async function(){hideRejected();try{await sb.auth.signOut()}catch(e){lockApp()}});
        function renderPfAvatar(url,name){var el=document.getElementById('pfAvatarPreview');if(!el)return;if(url){el.innerHTML='<img src="'+escapeHtml(url)+'" alt="Ảnh đại diện">'}else{el.textContent=initials(name||'HV')}}
        function openProfile(){
          if(!currentUser)return;
          var p=myProfile||{};
          var metaName=currentUser.user_metadata&&currentUser.user_metadata.full_name;
          document.getElementById('pfName').value=p.full_name||metaName||'';
          document.getElementById('pfDept').value=p.department||'';
          document.getElementById('pfEmail').value=currentUser.email||'';
          document.getElementById('pfCode').value=p.employee_code||'';
          document.getElementById('pfPosition').value=p.position||'';
          var sd=p.start_date?String(p.start_date).slice(0,10).split('-'):null;
          document.getElementById('pfStart').value=sd?(sd[2]+'/'+sd[1]+'/'+sd[0]):'';
          var matched=!!p.employee_code;
          document.getElementById('pfDept').disabled=matched;
          document.getElementById('pfDirHint').hidden=!matched;
          renderPfAvatar(p.avatar_url,p.full_name||metaName);
          document.getElementById('profileModal').classList.add('open');
        }
        function closeProfile(){document.getElementById('profileModal').classList.remove('open')}
        var pb=document.getElementById('profileBlock');
        if(pb){pb.addEventListener('click',openProfile);pb.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();openProfile()}})}
        document.getElementById('profileClose').addEventListener('click',closeProfile);
        document.getElementById('profileCancel').addEventListener('click',closeProfile);
        document.getElementById('profileModal').addEventListener('click',function(e){if(e.target===this)closeProfile()});
        document.getElementById('profileSave').addEventListener('click',async function(){
          if(!currentUser)return;
          var btn=this;btn.disabled=true;btn.textContent='Đang lưu…';
          try{
            var upd={full_name:document.getElementById('pfName').value.trim()};
            var deptEl=document.getElementById('pfDept');
            if(!deptEl.disabled)upd.department=deptEl.value||null;
            var r=await sb.from('profiles').update(upd).eq('id',currentUser.id);
            if(r.error)throw r.error;
            applyProfileToUI(await fetchMyProfile());
            closeProfile();showToast('Đã lưu thông tin cá nhân');
          }catch(e){showToast('Không lưu được, vui lòng thử lại')}
          btn.disabled=false;btn.textContent='Lưu thay đổi';
        });
        document.getElementById('avatarChangeBtn').addEventListener('click',function(){document.getElementById('avatarInput').click()});
        document.getElementById('avatarInput').addEventListener('change',async function(){
          var f=this.files&&this.files[0];if(!f||!currentUser)return;
          if(f.size>2*1024*1024){showToast('Ảnh quá lớn, hãy chọn ảnh dưới 2MB');this.value='';return}
          showToast('Đang tải ảnh lên…');
          try{
            var ext=(f.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
            var path=currentUser.id+'/avatar.'+ext;
            var up=await sb.storage.from('avatars').upload(path,f,{upsert:true,contentType:f.type});
            if(up.error)throw up.error;
            var pub=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
            var r2=await sb.from('profiles').update({avatar_url:pub}).eq('id',currentUser.id);
            if(r2.error)throw r2.error;
            applyProfileToUI(await fetchMyProfile());
            renderPfAvatar(pub+'?t='+Date.now(),myProfile&&myProfile.full_name);
            showToast('Đã đổi ảnh đại diện');
          }catch(e){showToast('Không tải được ảnh, vui lòng thử lại')}
          this.value='';
        });
        sb.auth.onAuthStateChange(function(evt,session){if(evt==='PASSWORD_RECOVERY'){IS_RECOVERY=true;showNewPassForm();return}handleSession(session)});
        if(IS_RECOVERY)showNewPassForm();
        else if(RECOVERY_EXPIRED)setAuthError('Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được dùng rồi. Bấm “Quên mật khẩu?” để nhận mail mới nhé.');
        sb.auth.getSession().then(function(r){handleSession(r.data&&r.data.session)}).catch(function(){});
      }
      initAuth();
      var views = document.querySelectorAll('.view');
      var navButtons = document.querySelectorAll('[data-view]');
      function switchView(id){
        views.forEach(function(v){v.classList.toggle('active',v.id===id)});
        navButtons.forEach(function(b){b.classList.toggle('active',b.getAttribute('data-view')===id)});
        window.scrollTo({top:0,behavior:'smooth'});
      }
      navButtons.forEach(function(btn){btn.addEventListener('click',function(){var v=btn.getAttribute('data-view');switchView(v);if(v==='route')showDevScreen(primaryDevScreen());if(v==='admin')openAdminView();if(v==='dash')renderDashboard();if(v==='rank'){var sc=document.querySelector('.segmented[data-group="scope"] button.active');renderRanking(sc?sc.getAttribute('data-scope'):'individual')}})});
      document.querySelectorAll('[data-admintab]').forEach(function(b){b.addEventListener('click',function(){switchAdminTab(b.getAttribute('data-admintab'))})});
      document.querySelectorAll('[data-goto]').forEach(function(btn){btn.addEventListener('click',function(){switchView(btn.getAttribute('data-goto'));if(btn.getAttribute('data-goto')==='route')showDevScreen(primaryDevScreen())})});
      var annReportBack=document.getElementById('annReportBack');
      if(annReportBack)annReportBack.addEventListener('click',function(){switchView('dash');renderDashboard()});
      var laptopReportBack=document.getElementById('laptopReportBack');
      if(laptopReportBack)laptopReportBack.addEventListener('click',function(){switchView('dash');renderDashboard()});
      var roadmapReportBack=document.getElementById('roadmapReportBack');
      if(roadmapReportBack)roadmapReportBack.addEventListener('click',function(){switchView('dash');renderDashboard()});

      var overlay=document.getElementById('lessonOverlay');
      var lastFocus=null;
      var lessonCompleted=false;
      var c3Viewed=false; /* Chặng 3 Cửa hàng (cũ): đã xem deck 19 slide thì xong — giữ để không mất hoàn thành cũ (Kem tách Chặng 3 16/11) */
      var ch3Subs={}; /* Chặng 3 Cửa hàng: từng mục nhỏ đã hoàn thành — Thu ngan/Tu van/Thuong chung = đã nộp bài; Ky thuat = đã xem xong deck */
      var officeC3Viewed=false,officeC4Viewed=false;
      var laptopViewed={}; /* Laptop v54 (07/12): lessonId 'laptop-bai-N' -> true khi da xem xong infographic (0 XP) — giu lai de tuong thich. Tu v55, tien trinh xem ghi bang deckSeen (fc-seen cua quiz nhom) + lesson_progress 'laptop-nhom-N'. */ /* Lộ trình Văn phòng (4 chặng, từ 18/11): Chặng 3 = Văn hoá 4C Nội bộ / Chặng 4 = 12 Không (xem xong deck thì xong). Flag C3/C4 cu (Phúc lợi) da xoa. */
      function openLesson(btn){
        lastFocus=btn;
        overlay.classList.add('open');document.body.style.overflow='hidden';
        document.getElementById('closeLesson').focus();
      }
      document.querySelectorAll('.open-lesson').forEach(function(btn){btn.addEventListener('click',function(){openLesson(btn)})});
      function closeLesson(){overlay.classList.remove('open');document.body.style.overflow='';if(lastFocus&&!lastFocus.disabled)lastFocus.focus()}
      document.getElementById('closeLesson').addEventListener('click',closeLesson);
      var welcomeOverlay=document.getElementById('welcomeOverlay');
      var m1=document.getElementById('module1Card');
      function openWelcome(){if(!welcomeOverlay)return;welcomeOverlay.classList.add('open');showSlide(0);document.body.style.overflow='hidden';var c=document.getElementById('closeWelcome');if(c)c.focus()}
      function closeWelcome(){if(!welcomeOverlay)return;welcomeOverlay.classList.remove('open');document.body.style.overflow='';if(m1)m1.focus()}
      if(m1){m1.addEventListener('click',openWelcome);m1.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();openWelcome()}})}
      var cw=document.getElementById('closeWelcome');if(cw)cw.addEventListener('click',closeWelcome);
      var wd=document.getElementById('welcomeDone');if(wd)wd.addEventListener('click',closeWelcome);
      if(welcomeOverlay)welcomeOverlay.addEventListener('click',function(e){if(e.target===welcomeOverlay)closeWelcome()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&welcomeOverlay&&welcomeOverlay.classList.contains('open'))closeWelcome()});
var ch1Deck=document.getElementById('ch1Deck');var ch1Alts=['Chào mừng đến với Văn hoá FASTCARE','Giới thiệu FASTCARE','Lịch sử hình thành','Sơ đồ tổ chức','Tầm nhìn','Sứ mệnh','Giá trị cốt lõi 3T — 01 Trung thực','Giá trị cốt lõi 3T — 02 Trách nhiệm','Giá trị cốt lõi 3T — 03 Tận tâm','Giá trị cốt lõi 3T — Nội bộ: 01 Trung thực','Giá trị cốt lõi 3T — Nội bộ: 02 Trách nhiệm','Giá trị cốt lõi 3T — Nội bộ: 03 Tận tâm','Ý nghĩa Logo FASTCARE','Chặng 1 đến đây thôi — Hẹn gặp ở Chặng 2'];if(ch1Deck){if(typeof CHANG1_SLIDES!=='undefined'&&CHANG1_SLIDES.length){CHANG1_SLIDES.forEach(function(src,j){var s=document.createElement('div');s.className='deck-slide'+(j===0?' active':'');var im=document.createElement('img');im.src=src;im.alt='Slide '+(j+1)+' · '+ch1Alts[j];s.appendChild(im);ch1Deck.appendChild(s)})}else{ch1Deck.innerHTML='<p style="color:var(--muted)">Slide đang tải, bạn thử mở lại sau nhé.</p>'}}
      var deckSlides=welcomeOverlay?welcomeOverlay.querySelectorAll('.deck-slide'):[];var dotsWrap=document.getElementById('deckDots');if(dotsWrap&&welcomeOverlay){dotsWrap.innerHTML='';deckSlides.forEach(function(_,j){var b=document.createElement('button');b.type='button';b.className='deck-dot'+(j===0?' active':'');b.setAttribute('aria-label','Slide '+(j+1));b.addEventListener('click',function(){showSlide(j)});dotsWrap.appendChild(b)})}var deckDots=dotsWrap?dotsWrap.querySelectorAll('.deck-dot'):[];var deckCount=document.getElementById('deckCount');var deckIdx=0;
      function showSlide(i){if(!deckSlides.length)return;deckIdx=Math.max(0,Math.min(deckSlides.length-1,i));deckSlides.forEach(function(sl,j){sl.classList.toggle('active',j===deckIdx)});deckDots.forEach(function(d,j){d.classList.toggle('active',j===deckIdx)});if(deckCount)deckCount.textContent=(deckIdx+1)+' / '+deckSlides.length;var pv=document.getElementById('deckPrev');var nx=document.getElementById('deckNext');if(pv)pv.disabled=deckIdx===0;if(nx)nx.disabled=deckIdx===deckSlides.length-1;deckSeen(SURVEY_ID,deckIdx,deckSlides.length);}
      var dp=document.getElementById('deckPrev');if(dp)dp.addEventListener('click',function(){showSlide(deckIdx-1)});
      var dn=document.getElementById('deckNext');if(dn)dn.addEventListener('click',function(){showSlide(deckIdx+1)});
      var deckBody=document.querySelector('.lesson-body.deck');if(deckBody){deckBody.addEventListener('click',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('deck-info')){var z=document.createElement('div');z.className='deck-zoomed';var im=document.createElement('img');im.src=t.src;im.alt=t.alt||'';z.appendChild(im);z.addEventListener('click',function(){z.remove()});document.body.appendChild(z)}})}
      if(welcomeOverlay){var tx=null;welcomeOverlay.addEventListener('touchstart',function(e){tx=e.changedTouches[0].clientX},{passive:true});welcomeOverlay.addEventListener('touchend',function(e){if(tx===null)return;var dx=e.changedTouches[0].clientX-tx;if(Math.abs(dx)>40){showSlide(deckIdx+(dx<0?1:-1))}tx=null},{passive:true})}
      document.addEventListener('keydown',function(e){if(welcomeOverlay&&welcomeOverlay.classList.contains('open')){if(e.key==='ArrowRight')showSlide(deckIdx+1);if(e.key==='ArrowLeft')showSlide(deckIdx-1)}});
      /* ---- Deck Chặng 4: 10 slide Văn hoá 4C (Nội bộ 5 rồi Khách hàng 5) — Kem chốt 11/11 ---- */
      var c4Overlay=document.getElementById('c4Overlay');
      function openC4(){if(!c4Overlay)return;var pr=document.getElementById('c4Proceed');if(pr)pr.textContent=lessonCompleted?'Chơi game 4C →':'Làm bài kiểm tra →';c4Overlay.classList.add('open');c4ShowSlide(0);document.body.style.overflow='hidden';var c=document.getElementById('closeC4');if(c)c.focus()}
      function closeC4(){if(!c4Overlay)return;c4Overlay.classList.remove('open');document.body.style.overflow=''}
      var c4Close=document.getElementById('closeC4');if(c4Close)c4Close.addEventListener('click',closeC4);
      if(c4Overlay)c4Overlay.addEventListener('click',function(e){if(e.target===c4Overlay)closeC4()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&c4Overlay&&c4Overlay.classList.contains('open'))closeC4()});
      var c4Deck=document.getElementById('c4Deck');var c4Alts=['Văn hoá 4C — Nội bộ (tổng quan)','C1 · Chủ động — Nội bộ','C2 · Cười — Nội bộ','C3 · Chào — Nội bộ','C4 · Cảm ơn — Nội bộ','Văn hoá 4C — Khách hàng (tổng quan)','C1 · Chủ động — Khách hàng','C2 · Cười — Khách hàng','C3 · Chào — Khách hàng','C4 · Cảm ơn — Khách hàng','Chặng 4 — Kết thúc'];if(c4Deck){if(typeof C4_SLIDES!=='undefined'&&C4_SLIDES.length){C4_SLIDES.forEach(function(src,j){var s=document.createElement('div');s.className='deck-slide'+(j===0?' active':'');var im=document.createElement('img');im.src=src;im.alt='Slide '+(j+1)+' · '+c4Alts[j];s.appendChild(im);c4Deck.appendChild(s)})}else{c4Deck.innerHTML='<p style="color:var(--muted)">Slide đang tải, bạn thử mở lại sau nhé.</p>'}}
      var c4Slides=c4Overlay?c4Overlay.querySelectorAll('.deck-slide'):[];var c4DotsWrap=document.getElementById('c4DeckDots');if(c4DotsWrap&&c4Overlay){c4DotsWrap.innerHTML='';c4Slides.forEach(function(_,j){var b=document.createElement('button');b.type='button';b.className='deck-dot'+(j===0?' active':'');b.setAttribute('aria-label','Slide '+(j+1));b.addEventListener('click',function(){c4ShowSlide(j)});c4DotsWrap.appendChild(b)})}var c4Dots=c4DotsWrap?c4DotsWrap.querySelectorAll('.deck-dot'):[];var c4DeckCount=document.getElementById('c4DeckCount');var c4Idx=0;
      function c4ShowSlide(i){if(!c4Slides.length)return;c4Idx=Math.max(0,Math.min(c4Slides.length-1,i));c4Slides.forEach(function(sl,j){sl.classList.toggle('active',j===c4Idx)});c4Dots.forEach(function(d,j){d.classList.toggle('active',j===c4Idx)});if(c4DeckCount)c4DeckCount.textContent=(c4Idx+1)+' / '+c4Slides.length;var pv=document.getElementById('c4DeckPrev');var nx=document.getElementById('c4DeckNext');if(pv)pv.disabled=c4Idx===0;if(nx)nx.disabled=c4Idx===c4Slides.length-1;deckSeen(LESSON_ID,c4Idx,c4Slides.length);}
      var c4dp=document.getElementById('c4DeckPrev');if(c4dp)c4dp.addEventListener('click',function(){c4ShowSlide(c4Idx-1)});
      var c4dn=document.getElementById('c4DeckNext');if(c4dn)c4dn.addEventListener('click',function(){c4ShowSlide(c4Idx+1)});
      if(c4Overlay){var c4tx=null;c4Overlay.addEventListener('touchstart',function(e){c4tx=e.changedTouches[0].clientX},{passive:true});c4Overlay.addEventListener('touchend',function(e){if(c4tx===null)return;var dx=e.changedTouches[0].clientX-c4tx;if(Math.abs(dx)>40){c4ShowSlide(c4Idx+(dx<0?1:-1))}c4tx=null},{passive:true})}
      document.addEventListener('keydown',function(e){if(c4Overlay&&c4Overlay.classList.contains('open')){if(e.key==='ArrowRight')c4ShowSlide(c4Idx+1);if(e.key==='ArrowLeft')c4ShowSlide(c4Idx-1)}});
      /* Nút tiếp tục trong overlay Chặng 4: đóng deck rồi sang quiz (chưa xong quiz) hoặc game (đã xong quiz). */
      var c4ProceedBtn=document.getElementById('c4Proceed');
      if(c4ProceedBtn)c4ProceedBtn.addEventListener('click',function(){
        closeC4();
        if(!lessonCompleted){openLesson(null);return;}
        var gb=document.getElementById('gameEntryBtn');if(gb)gb.click();
      });
      /* ---- Deck Chặng 5: 18 slide Quy định 4 Không và 12 Không (divider 12 → 12 Không → divider 4 → 4 Không) — Kem chốt 11/11 ---- */
      var c5Overlay=document.getElementById('c5Overlay');
      function openC5(){if(!c5Overlay)return;c5Overlay.classList.add('open');c5ShowSlide(0);document.body.style.overflow='hidden';var c=document.getElementById('closeC5');if(c)c.focus()}
      function closeC5(){if(!c5Overlay)return;c5Overlay.classList.remove('open');document.body.style.overflow=''}
      var c5Close=document.getElementById('closeC5');if(c5Close)c5Close.addEventListener('click',closeC5);
      if(c5Overlay)c5Overlay.addEventListener('click',function(e){if(e.target===c5Overlay)closeC5()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&c5Overlay&&c5Overlay.classList.contains('open'))closeC5()});
      var c5Deck=document.getElementById('c5Deck');var c5Alts=['Quy định 12 Không — Nội bộ (mở đầu)','Không 01 · Biển thủ tài chính','Không 02 · Mang tài sản ra ngoài','Không 03 · Nói xấu đồng nghiệp','Không 04 · Quấy rối đồng nghiệp','Không 05 · Tệ nạn xã hội','Không 06 · Nghỉ không phép','Không 07 · Buôn bán linh kiện','Không 08 · Trộm cắp tài sản','Không 09 · Gây thương tích','Không 10 · Cưỡng ép, đe doạ','Không 11 · Bí mật kinh doanh','Không 12 · Lương, thưởng','Quy định 4 Không — Khách hàng (mở đầu)','Không 01 · Tranh cãi, đe doạ (khách hàng)','Không 02 · Can thiệp dữ liệu (khách hàng)','Không 03 · Lấy máy dùng riêng (khách hàng)','Không 04 · Tư lợi, tráo linh kiện (khách hàng)'];if(c5Deck){if(typeof C5_SLIDES!=='undefined'&&C5_SLIDES.length){C5_SLIDES.forEach(function(src,j){var s=document.createElement('div');s.className='deck-slide'+(j===0?' active':'');var im=document.createElement('img');im.src=src;im.alt='Slide '+(j+1)+' · '+c5Alts[j];s.appendChild(im);c5Deck.appendChild(s)})}else{c5Deck.innerHTML='<p style="color:var(--muted)">Slide đang tải, bạn thử mở lại sau nhé.</p>'}}
      var c5Slides=c5Overlay?c5Overlay.querySelectorAll('.deck-slide'):[];var c5DotsWrap=document.getElementById('c5DeckDots');if(c5DotsWrap&&c5Overlay){c5DotsWrap.innerHTML='';c5Slides.forEach(function(_,j){var b=document.createElement('button');b.type='button';b.className='deck-dot'+(j===0?' active':'');b.setAttribute('aria-label','Slide '+(j+1));b.addEventListener('click',function(){c5ShowSlide(j)});c5DotsWrap.appendChild(b)})}var c5Dots=c5DotsWrap?c5DotsWrap.querySelectorAll('.deck-dot'):[];var c5DeckCount=document.getElementById('c5DeckCount');var c5Idx=0;
      function c5ShowSlide(i){if(!c5Slides.length)return;c5Idx=Math.max(0,Math.min(c5Slides.length-1,i));c5Slides.forEach(function(sl,j){sl.classList.toggle('active',j===c5Idx)});c5Dots.forEach(function(d,j){d.classList.toggle('active',j===c5Idx)});if(c5DeckCount)c5DeckCount.textContent=(c5Idx+1)+' / '+c5Slides.length;var pv=document.getElementById('c5DeckPrev');var nx=document.getElementById('c5DeckNext');if(pv)pv.disabled=c5Idx===0;if(nx)nx.disabled=c5Idx===c5Slides.length-1;deckSeen(SURVEY5_ID,c5Idx,c5Slides.length);}
      var c5dp=document.getElementById('c5DeckPrev');if(c5dp)c5dp.addEventListener('click',function(){c5ShowSlide(c5Idx-1)});
      var c5dn=document.getElementById('c5DeckNext');if(c5dn)c5dn.addEventListener('click',function(){c5ShowSlide(c5Idx+1)});
      if(c5Overlay){var c5tx=null;c5Overlay.addEventListener('touchstart',function(e){c5tx=e.changedTouches[0].clientX},{passive:true});c5Overlay.addEventListener('touchend',function(e){if(c5tx===null)return;var dx=e.changedTouches[0].clientX-c5tx;if(Math.abs(dx)>40){c5ShowSlide(c5Idx+(dx<0?1:-1))}c5tx=null},{passive:true})}
      document.addEventListener('keydown',function(e){if(c5Overlay&&c5Overlay.classList.contains('open')){if(e.key==='ArrowRight')c5ShowSlide(c5Idx+1);if(e.key==='ArrowLeft')c5ShowSlide(c5Idx-1)}});
      /* Cuộn tới quiz trong overlay deck: cuộn TRỰC TIẾP khung .lesson (khung cuộn thật, overflow:auto).
         scrollIntoView() thuần đôi khi không cuộn được trong overlay fixed + body overflow:hidden
         (Kem bấm "Làm bài kiểm tra →" nhiều lần vẫn không thấy quiz, 17/11). */
      function scrollQuizIntoView(el){
        if(!el)return;
        var sc=el.closest?el.closest('.lesson'):null;
        if(sc&&sc.scrollTo){
          var r=el.getBoundingClientRect(),sr=sc.getBoundingClientRect();
          sc.scrollTo({top:sc.scrollTop+(r.top-sr.top),behavior:'auto'});
        }else{
          el.scrollIntoView({behavior:'auto',block:'start'});
        }
      }
      /* Nút "Đã xem xong" trong overlay Chặng 5: chỉ đóng deck (chặng đọc, chưa có quiz/game). */
      var c5DoneBtn=document.getElementById('c5Done');
      if(c5DoneBtn)c5DoneBtn.addEventListener('click',function(){var qz=document.getElementById('c5Quiz');if(qz)scrollQuizIntoView(qz)});
      /* ---- Deck Chặng 2 — TÁCH 2 deck theo khối (Kem chốt 16/11): Cửa hàng 13 slide
         (đồng phục Cửa hàng + giờ làm việc + Công/Ca + Tác phong), Văn phòng 11 slide
         (đồng phục Văn phòng + Công/Ca + Tác phong). Deck nạp động mỗi lần mở. ---- */
      var c2Overlay=document.getElementById('c2Overlay');
      var c2Deck=document.getElementById('c2Deck');
      var c2DotsWrap=document.getElementById('c2DeckDots');
      var c2DeckCount=document.getElementById('c2DeckCount');
      var c2Slides=[];var c2Dots=[];var c2Idx=0;
      var C2_ALTS=['Chặng 2 — Vi phạm về Đồng phục','Đồng phục Khối Cửa hàng — Nhân viên nữ','Đồng phục Khối Cửa hàng — Nhân viên nam','Đồng phục Khối Cửa hàng — Kỹ thuật Trưởng / Kỹ thuật Leader','Đồng phục Khối Văn phòng — Nhân viên nữ','Đồng phục Khối Văn phòng — Nhân viên nam','Chặng 2 — Quy định về Công/Ca làm việc','Thời gian làm việc — Khối Cửa hàng','Quy định về Công/Ca làm việc — Chấm công, đi trễ, về sớm','Quy định về Công/Ca làm việc — Kỷ luật làm việc','Chặng 2 — Quy định về Tác phong làm việc','Quy định về Tác phong làm việc — Tác phong làm việc','Quy định về Tác phong làm việc — Trách nhiệm công việc','Quy định về Tác phong làm việc — Nghiêm cấm','Chặng 2 — Kết thúc','Thời gian làm việc — Khối Văn phòng','Quy định về Công/Ca làm việc — Khối Văn phòng','Quy định về Tác phong làm việc — Khối Văn phòng'];
      var C2_STORE_IDX=[0,1,2,3,6,7,8,9,10,11,12,13,14];
      var C2_OFFICE_IDX=[0,4,5,6,15,16,10,17,14];
      function c2Pick(idx){var sl=[],al=[];idx.forEach(function(i){if(typeof C2_SLIDES!=='undefined'&&C2_SLIDES[i]){sl.push(C2_SLIDES[i]);al.push(C2_ALTS[i])}});return{slides:sl,alts:al}}
      function buildC2Deck(slides,alts){
        if(!c2Deck)return;
        c2Deck.querySelectorAll('.deck-slide').forEach(function(s){s.remove()});
        if(slides&&slides.length){slides.forEach(function(src,j){var s=document.createElement('div');s.className='deck-slide'+(j===0?' active':'');var im=document.createElement('img');im.src=src;im.alt='Slide '+(j+1)+' · '+(alts[j]||'');s.appendChild(im);c2Deck.appendChild(s)})}
        c2Slides=c2Overlay?c2Overlay.querySelectorAll('.deck-slide'):[];
        if(c2DotsWrap){c2DotsWrap.innerHTML='';c2Slides.forEach(function(_,j){var b=document.createElement('button');b.type='button';b.className='deck-dot'+(j===0?' active':'');b.setAttribute('aria-label','Slide '+(j+1));b.addEventListener('click',function(){c2ShowSlide(j)});c2DotsWrap.appendChild(b)})}
        c2Dots=c2DotsWrap?c2DotsWrap.querySelectorAll('.deck-dot'):[];
        c2Idx=0;
      }
      function c2SetTexts(note,quizIntro){var nt=document.getElementById('c2Note');if(nt)nt.textContent=note;var qi=document.getElementById('c2QuizIntro');if(qi)qi.textContent=quizIntro;}
      function c2ShowQuiz(which){var q=document.getElementById('c2Quiz');var qo=document.getElementById('c2QuizOffice');if(q)q.style.display=which==='office'?'none':'';if(qo)qo.style.display=which==='office'?'':'none';}
      function openC2(){if(!c2Overlay)return;var d=c2Pick(C2_STORE_IDX);buildC2Deck(d.slides,d.alts);c2SetTexts('Xem hết 13 slide để nắm rõ đồng phục khối Cửa hàng, thời gian làm việc, quy định về Công/Ca làm việc và quy định về Tác phong làm việc nhé.','Xem xong 13 slide rồi, trả lời 10 câu dưới đây nhé. Đúng 10/10 sẽ cộng 10 XP.');c2ShowQuiz('store');c2Overlay.classList.add('open');c2ShowSlide(0);document.body.style.overflow='hidden';var c=document.getElementById('closeC2');if(c)c.focus()}
      function openC2Office(){if(!c2Overlay)return;var d=c2Pick(C2_OFFICE_IDX);buildC2Deck(d.slides,d.alts);c2SetTexts('Xem hết 9 slide để nắm rõ đồng phục khối Văn phòng, thời gian làm việc, quy định về Công/Ca làm việc và quy định về Tác phong làm việc nhé.','Xem xong 9 slide rồi, trả lời 10 câu dưới đây nhé. Đúng 10/10 sẽ cộng 10 XP.');c2ShowQuiz('office');c2Overlay.classList.add('open');c2ShowSlide(0);document.body.style.overflow='hidden';var c=document.getElementById('closeC2');if(c)c.focus()}
      function closeC2(){if(!c2Overlay)return;c2Overlay.classList.remove('open');document.body.style.overflow=''}
      var c2Close=document.getElementById('closeC2');if(c2Close)c2Close.addEventListener('click',closeC2);
      if(c2Overlay)c2Overlay.addEventListener('click',function(e){if(e.target===c2Overlay)closeC2()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&c2Overlay&&c2Overlay.classList.contains('open'))closeC2()});
      function c2ShowSlide(i){if(!c2Slides.length)return;c2Idx=Math.max(0,Math.min(c2Slides.length-1,i));c2Slides.forEach(function(sl,j){sl.classList.toggle('active',j===c2Idx)});c2Dots.forEach(function(d,j){d.classList.toggle('active',j===c2Idx)});if(c2DeckCount)c2DeckCount.textContent=(c2Idx+1)+' / '+c2Slides.length;var pv=document.getElementById('c2DeckPrev');var nx=document.getElementById('c2DeckNext');if(pv)pv.disabled=c2Idx===0;if(nx)nx.disabled=c2Idx===c2Slides.length-1;deckSeen(SURVEY2_ID,c2Idx,c2Slides.length);}
      var c2dp=document.getElementById('c2DeckPrev');if(c2dp)c2dp.addEventListener('click',function(){c2ShowSlide(c2Idx-1)});
      var c2dn=document.getElementById('c2DeckNext');if(c2dn)c2dn.addEventListener('click',function(){c2ShowSlide(c2Idx+1)});
      if(c2Overlay){var c2tx=null;c2Overlay.addEventListener('touchstart',function(e){c2tx=e.changedTouches[0].clientX},{passive:true});c2Overlay.addEventListener('touchend',function(e){if(c2tx===null)return;var dx=e.changedTouches[0].clientX-c2tx;if(Math.abs(dx)>40){c2ShowSlide(c2Idx+(dx<0?1:-1))}c2tx=null},{passive:true})}
      document.addEventListener('keydown',function(e){if(c2Overlay&&c2Overlay.classList.contains('open')){if(e.key==='ArrowRight')c2ShowSlide(c2Idx+1);if(e.key==='ArrowLeft')c2ShowSlide(c2Idx-1)}});
      /* Nút "Đã xem xong" trong overlay Chặng 2: chỉ đóng deck (chặng đọc, chưa có quiz/game). */
      var c2DoneBtn=document.getElementById('c2Done');
      if(c2DoneBtn)c2DoneBtn.addEventListener('click',function(){var qo=document.getElementById('c2QuizOffice');if(qo&&qo.style.display!=='none'){scrollQuizIntoView(qo);return;}var qz=document.getElementById('c2Quiz');if(qz)scrollQuizIntoView(qz)});
      /* ---- Deck chung (generic) — Kem chốt 16/11: dùng cho các deck xem-xong-thì-xong:
         mục nhỏ Chặng 3 Cửa hàng (Thu ngân / Tư vấn / Phản hồi cam) và Chặng 3/4 Văn phòng (tu 18/11).
         Mỗi lần mở: nạp đúng slice slide, nút "Đã xem xong" ghi lesson_progress lessonId (0 XP). */
      var C3_ALTS_ALL=['Chặng 3 — Phúc lợi (mở đầu)','Thăm hỏi, trợ cấp','Quà lễ, Tết','Động viên, khen thưởng','Phong trào thi đua','Chính sách thưởng — Cửa hàng','Thưởng Phản hồi cam — 4 tiêu chí tính điểm','Thưởng 5 tiêu chí — Cửa hàng','Thưởng dịch vụ cá nhân — Mức thưởng & cách tính điểm','Thưởng dịch vụ cá nhân — Lỗi trừ điểm','Thang điểm cửa hàng — 5 tiêu chí','Cách tính các tỷ lệ — Thưởng 5 tiêu chí','Mức thưởng theo điểm cửa hàng','Hệ số doanh thu & Điều kiện kèm theo','Thưởng khách hài lòng','Chính sách lương thưởng — Thu ngân kiêm kho','Lương thử việc — Thu ngân kiêm kho','Lương chính thức — Thu ngân kiêm kho','Quy định lương — Thu ngân kiêm kho','Chính sách lương thưởng — Nhân viên Tư vấn','Lương thử việc — Nhân viên Tư vấn','Lương chính thức — Nhân viên Tư vấn','Quy định lương — Nhân viên Tư vấn','Quy định mức hoa hồng & Thưởng KPIs — Phụ kiện Tư vấn','Hoa hồng — Dán cường lực, phụ kiện & sửa chữa','Thưởng KPIs — Phụ kiện','Thưởng cá nhân cao nhất — Phụ kiện','Chính sách hoa hồng — Kỹ thuật thay thế','Đối tượng áp dụng & Mức hoa hồng — Kỹ thuật thay thế','Trả phí, bảo hành khi nghỉ việc — Kỹ thuật thay thế','Bảng hoa hồng dịch vụ Mobile (1/3) — Kỹ thuật','Bảng hoa hồng dịch vụ Mobile (2/3) — Kỹ thuật','Bảng hoa hồng dịch vụ Mobile (3/3) — Kỹ thuật','Bảng hoa hồng dịch vụ Laptop (1/2) — Kỹ thuật','Bảng hoa hồng dịch vụ Laptop (2/2) — Kỹ thuật','Quy định chung — Kỹ thuật thay thế'];
      var C5_ALTS_12=['Chặng 5 — 12 Không (mở đầu)','Không 01','Không 02','Không 03','Không 04','Không 05','Không 06','Không 07','Không 08','Không 09','Không 10','Không 11','Không 12'];
      var genDeckOverlay=document.getElementById('genDeckOverlay');
      var genDeckCfg=null,genDeckIdx=0;
      async function markViewed(lessonId){
        if(!currentUser)return false;
        try{var r=await sb.from('lesson_progress').upsert({user_id:currentUser.id,lesson_id:lessonId,completed:true,xp_earned:0},{onConflict:'user_id,lesson_id'});if(r.error)throw r.error;return true}catch(e){dbErrorToast();return false}
      }
      function openGenDeck(cfg){
        if(!genDeckOverlay)return;
        genDeckCfg=cfg;genDeckIdx=0;
        var deck=document.getElementById('genDeck');
        if(deck){
          deck.querySelectorAll('.deck-slide').forEach(function(el){el.remove()});
          (cfg.slides||[]).forEach(function(src,j){
            var d=document.createElement('div');d.className='deck-slide'+(j===0?' active':'');
            var im=document.createElement('img');im.src=src;im.alt='Slide '+(j+1)+' · '+((cfg.alts||[])[j]||'Bài học');
            d.appendChild(im);deck.appendChild(d);
          });
        }
        var t=document.getElementById('genDeckTitle');if(t)t.textContent=cfg.title||'Deck bài học';
        var nt=document.getElementById('genDeckNote');if(nt)nt.textContent=cfg.note||'';
        var db=document.getElementById('genDeckDone');if(db)db.textContent=(cfg.lessonId==='chinh-sach-thu-ngan'||cfg.lessonId==='chinh-sach-tu-van'||cfg.lessonId==='thuong-phan-hoi-cam'||(cfg.lessonId||'').indexOf('laptop-nhom-')===0)?'Làm bài kiểm tra →':(cfg.doneLabel||'Đã xem xong →');
        var _q3tn=document.getElementById('ch3ThuNganQuiz');if(_q3tn)_q3tn.style.display=cfg.lessonId==='chinh-sach-thu-ngan'?'':'none';var _q3tv=document.getElementById('ch3TuVanQuiz');if(_q3tv)_q3tv.style.display=cfg.lessonId==='chinh-sach-tu-van'?'':'none';var _q3tc=document.getElementById('ch3ThuongChungQuiz');if(_q3tc)_q3tc.style.display=cfg.lessonId==='thuong-phan-hoi-cam'?'':'none';
        genDeckRenderDots();genDeckShowSlide(0);
        genDeckOverlay.classList.add('open');document.body.style.overflow='hidden';
        renderLaptopQuizInOverlay(); /* deck Laptop: chen quiz (hoac goi y khoa) vao slot duoi deck; deck khac: xoa slot */
        var c=document.getElementById('closeGenDeck');if(c)c.focus();
      }
      function closeGenDeck(){if(!genDeckOverlay)return;genDeckOverlay.classList.remove('open');document.body.style.overflow='';var _ls=document.getElementById('laptopQuizSlot');if(_ls)_ls.innerHTML='';/* gỡ quiz Laptop đã chèn khỏi overlay (mở deck khác không còn thấy) */}
      function genDeckSlides(){return genDeckOverlay?genDeckOverlay.querySelectorAll('.deck-slide'):[]}
      function genDeckRenderDots(){
        var w=document.getElementById('genDeckDots');if(!w)return;
        w.innerHTML='';
        genDeckSlides().forEach(function(_,j){
          var b=document.createElement('button');b.type='button';b.className='deck-dot'+(j===genDeckIdx?' active':'');
          b.setAttribute('aria-label','Slide '+(j+1));b.addEventListener('click',function(){genDeckShowSlide(j)});w.appendChild(b);
        });
      }
      function genDeckShowSlide(i){
        var slides=genDeckSlides();if(!slides.length)return;
        genDeckIdx=Math.max(0,Math.min(slides.length-1,i));
        slides.forEach(function(sl,j){sl.classList.toggle('active',j===genDeckIdx)});
        var dots=document.getElementById('genDeckDots');
        if(dots)dots.querySelectorAll('.deck-dot').forEach(function(d,j){d.classList.toggle('active',j===genDeckIdx)});
        var cc=document.getElementById('genDeckCount');if(cc)cc.textContent=(genDeckIdx+1)+' / '+slides.length;
        var pv=document.getElementById('genDeckPrev');var nx=document.getElementById('genDeckNext');
        if(pv)pv.disabled=genDeckIdx===0;if(nx)nx.disabled=genDeckIdx===slides.length-1;
        var _dk=genDeckCfg&&genDeckCfg.lessonId;if(_dk==='chinh-sach-thu-ngan')_dk=SURVEY3_THU_NGAN_ID;else if(_dk==='chinh-sach-tu-van')_dk=SURVEY3_TU_VAN_ID;else if(_dk==='thuong-phan-hoi-cam')_dk=SURVEY3_THUONG_CHUNG_ID;else if(_dk==='laptop-nhom-1')_dk=LAPTOP_QUIZ_ID;if(_dk){var _deckDone=deckSeen(_dk,genDeckIdx,slides.length);if(_deckDone&&genDeckCfg&&genDeckCfg.lessonId&&(genDeckCfg.lessonId.indexOf('laptop-nhom-')===0))renderLaptopQuizInOverlay();} /* deck Nhom 1 Laptop (6 slide) -> ghi vao seen cua quiz nhom, nhu mau Chang 3; vua xem het deck thi hien quiz trong overlay */
      }
      var _gdClose=document.getElementById('closeGenDeck');if(_gdClose)_gdClose.addEventListener('click',closeGenDeck);
      if(genDeckOverlay)genDeckOverlay.addEventListener('click',function(e){if(e.target===genDeckOverlay)closeGenDeck()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&genDeckOverlay&&genDeckOverlay.classList.contains('open'))closeGenDeck()});
      var _gdp=document.getElementById('genDeckPrev');if(_gdp)_gdp.addEventListener('click',function(){genDeckShowSlide(genDeckIdx-1)});
      var _gdn=document.getElementById('genDeckNext');if(_gdn)_gdn.addEventListener('click',function(){genDeckShowSlide(genDeckIdx+1)});
      if(genDeckOverlay){var _gtx=null;genDeckOverlay.addEventListener('touchstart',function(e){_gtx=e.changedTouches[0].clientX},{passive:true});genDeckOverlay.addEventListener('touchend',function(e){if(_gtx===null)return;var dx=e.changedTouches[0].clientX-_gtx;if(Math.abs(dx)>40){genDeckShowSlide(genDeckIdx+(dx<0?1:-1))}_gtx=null},{passive:true})}
      document.addEventListener('keydown',function(e){if(genDeckOverlay&&genDeckOverlay.classList.contains('open')){if(e.key==='ArrowRight')genDeckShowSlide(genDeckIdx+1);if(e.key==='ArrowLeft')genDeckShowSlide(genDeckIdx-1)}});
      var _gdDone=document.getElementById('genDeckDone');
      if(_gdDone)_gdDone.addEventListener('click',async function(){
        if(!genDeckCfg)return;
        var cfg=genDeckCfg;
        if(cfg.lessonId==='chinh-sach-thu-ngan'){var _q=document.getElementById('ch3ThuNganQuiz');if(_q)scrollQuizIntoView(_q);return;}
        if(cfg.lessonId==='chinh-sach-tu-van'){var _q2=document.getElementById('ch3TuVanQuiz');if(_q2)scrollQuizIntoView(_q2);return;}
        if(cfg.lessonId==='thuong-phan-hoi-cam'){var _q3=document.getElementById('ch3ThuongChungQuiz');if(_q3)scrollQuizIntoView(_q3);return;}
        if((cfg.lessonId||'').indexOf('laptop-nhom-')===0){await laptopDeckDone();return;}
        var ok=await markViewed(cfg.lessonId);
        if(cfg.lessonId==='van-hoa-4c-noi-bo'){officeC3Viewed=true;} /* Chặng 3 VP (tu 18/11) */
        if(cfg.lessonId==='muoi-hai-khong'){officeC4Viewed=true;} /* Chặng 4 VP (tu 18/11) */
        if(cfg.lessonId==='chinh-sach-thu-ngan'||cfg.lessonId==='chinh-sach-tu-van'||cfg.lessonId==='chinh-sach-ky-thuat'||cfg.lessonId==='thuong-phan-hoi-cam'){
          ch3Subs[cfg.lessonId]=true;
          if(storeCh3Done()){await markViewed('phuc-loi');c3Viewed=true;} /* đủ mục nhỏ → Chặng 3 xong (Dashboard vẫn đếm 'phuc-loi') */
        }
        closeGenDeck();
        if(ok){showToast('Đã ghi nhận bạn đã xem xong');refreshMyStats();}
      });
      /* ---- Picker Chặng 3 Cửa hàng (Kem chốt 16/11): chọn mục nhỏ theo vị trí ---- */
      function openCh3Picker(){
        var vis=visibleCh3Subs();
        var rows=vis.map(function(su){
          var done=!!ch3Subs[su.lessonId];
          var soon=su.slice===null;
          var _sc=0;if(done){if(su.lessonId==='chinh-sach-thu-ngan')_sc=bestPassScoreFor(SURVEY3_THU_NGAN_ID,10);else if(su.lessonId==='chinh-sach-tu-van')_sc=bestPassScoreFor(SURVEY3_TU_VAN_ID,10);else if(su.lessonId==='thuong-phan-hoi-cam')_sc=bestPassScoreFor(SURVEY3_THUONG_CHUNG_ID,10);}
          var st=soon?'<span style="color:var(--muted)">Sắp có</span>':done?(_sc>0?'<span style="color:var(--teal)">✓ '+_sc+'/10</span>':'<span style="color:var(--teal)">✓ Đã hoàn thành</span>'):'<span style="color:var(--brand-strong)">Vào học →</span>';
          return '<button type="button" data-ch3sub="'+su.key+'" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fffefb;border:1.5px solid '+(done?'#f6d9bc':su.slice===null?'var(--line)':'var(--line)')+';border-radius:14px;padding:12px 14px;cursor:pointer;font:inherit;color:inherit;opacity:'+(soon?'.7':'1')+'"><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">'+escapeHtml(su.name)+'</b><span style="display:block;font-size:13px;color:var(--muted)">'+escapeHtml(su.desc)+'</span></span><span style="flex:none;font-size:13px;font-weight:700">'+st+'</span></button>';
        }).join('');
        openDevModal('<div style="position:relative"><button class="close-btn" id="devModalClose" aria-label="Đóng" style="position:absolute;right:0;top:0">×</button><h3 style="margin:0 0 4px;padding-right:44px">Chặng 3 · Chính sách - Phúc lợi</h3><p style="color:var(--muted);margin:0 0 14px;font-size:14px;line-height:1.5">Chọn mục theo vị trí của bạn. Hoàn thành xong mục của mình là xong Chặng 3.</p><div style="display:grid;gap:10px">'+rows+'</div></div>');
        var box=document.getElementById('devModalBox');
        if(box)box.querySelectorAll('[data-ch3sub]').forEach(function(b){
          b.addEventListener('click',function(){
            var key=b.getAttribute('data-ch3sub');
            var sub=CH3_SUBS.filter(function(x){return x.key===key})[0];
            if(!sub)return;
            if(sub.slice===null){showToast('Nội dung Kỹ thuật đang được chuẩn bị');return;}
            closeDevModal();
            var slides=(typeof C3_SLIDES!=='undefined'?C3_SLIDES:[]).slice(sub.slice[0],sub.slice[1]);
            var alts=C3_ALTS_ALL.slice(sub.slice[0],sub.slice[1]);
            openGenDeck({title:'Chặng 3 · '+sub.name,slides:slides,alts:alts,note:'Xem hết '+slides.length+' slide của mục '+sub.name+' nhé.',lessonId:sub.lessonId});
          });
        });
      }
      overlay.addEventListener('click',function(e){if(e.target===overlay)closeLesson()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&overlay.classList.contains('open'))closeLesson()});
      document.querySelectorAll('.question').forEach(function(q){q.querySelectorAll('.option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(LESSON_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;quizAbortCheck(LESSON_ID,'.question','.option',10,'c4')})})});
      /* Danh sách phẳng các Bài của Lộ trình chung (30 ngày) — thay cho 5 thẻ Mô-đun cũ.
         Bài 1–3 đã có nội dung thật (deck Canva + khảo sát, clip + quiz, game 4C);
         Bài 4–12 là nội dung sẽ bổ sung sau (chưa có nội dung nên mặc định CHƯA MỞ,
         sau này Kem mở bằng công tắc trong Quản trị học viên — bảng lesson_settings, SQL v12). */
      /* ===== Cai dat bai hoc + Nhac hen theo deadline that (SQL v12) =====
         Bang lesson_settings (1 dong / chang): is_open + deadline (timestamptz, null = khong han).
         Kem dat trong Quan tri cong cu -> "Cai dat bai hoc". Chua chay SQL v12 thi
         lessonSettings={} va moi ham duoi dung mac dinh ghi cung cu, khong crash.
         Quy tac Kem chot 04/11: deadline dat tung chang; qua han ma chua xong thi KHOA
         (loi Kem: "se khoa/se het han"); nguong "sap het han" = 3 ngay; nhac trong web
         (khung Nhac nho + chuong), chua co push khi dong web. */
      var lessonSettings={};
      var lessonSettingsLoaded=false;
      var URGENT_DAYS=3;
      function lessonSetting(id){return lessonSettings[id]||null}
      function lessonDeadlineMs(id){var s=lessonSetting(id);if(!s||!s.deadline)return null;var t=new Date(s.deadline).getTime();return isNaN(t)?null:t}
      function commonLessonExpired(i){
        return false; /* Lộ trình chung không có deadline (Kem chốt 13/11) */
      }
      async function loadLessonSettings(){
        lessonSettings={};lessonSettingsLoaded=false;
        if(!sb)return;
        try{
          var res=await sb.from('lesson_settings').select('lesson_id,is_open,deadline');
          if(res.error)throw res.error;
          (res.data||[]).forEach(function(r){lessonSettings[r.lesson_id]={is_open:!!r.is_open,deadline:r.deadline||null}});
          lessonSettingsLoaded=true;
        }catch(e){/* bang chua co (chua chay SQL v12) — dung mac dinh, khong crash */}
        renderReminders();
      }
      /* Hạn nộp: ô nhập dạng dd/mm/yyyy, thêm giờ nếu muốn khóa đúng giờ
         (vd 12/11/2026 17:00 — Kem chốt 05/11). Không nhập giờ thì tính đến
         cuối ngày (23:59) để cả ngày đó vẫn làm được. Ô date mặc định của
         trình duyệt hiện mm/dd/yyyy theo ngôn ngữ trình duyệt nên không dùng
         được, phải dùng ô text + tự kiểm tra. */
      function parseDeadlineInput(v){
        var m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?$/.exec(String(v||'').trim());
        if(!m)return null;
        var d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]);
        var hh=m[4]===undefined?23:Number(m[4]),mi=m[5]===undefined?59:Number(m[5]);
        if(mo<1||mo>12||d<1||d>31||hh<0||hh>23||mi<0||mi>59)return null;
        var dt=new Date(y,mo-1,d,hh,mi);
        if(dt.getFullYear()!==y||dt.getMonth()!==mo-1||dt.getDate()!==d||dt.getHours()!==hh||dt.getMinutes()!==mi)return null;
        return{day:d,month:mo,year:y,hour:hh,minute:mi};
      }
      function isValidDeadlineInput(v){
        return !!parseDeadlineInput(v);
      }
      function normalizeDeadlineInput(v){
        var p=parseDeadlineInput(v);
        if(!p)return v;
        return String(p.day).padStart(2,'0')+'/'+String(p.month).padStart(2,'0')+'/'+p.year+' '+String(p.hour).padStart(2,'0')+':'+String(p.minute).padStart(2,'0');
      }
      function deadlineInputToIso(v){
        if(!v)return null;
        var p=parseDeadlineInput(v);
        if(!p)return null;
        var dd=String(p.day).padStart(2,'0'),mm=String(p.month).padStart(2,'0');
        var hh=String(p.hour).padStart(2,'0'),mi=String(p.minute).padStart(2,'0');
        var ss=(p.hour===23&&p.minute===59)?'59':'00';
        return p.year+'-'+mm+'-'+dd+'T'+hh+':'+mi+':'+ss+'+07:00';
      }
      function deadlineIsoToInput(iso){
        if(!iso)return '';
        var d=new Date(iso);if(isNaN(d.getTime()))return '';
        var dd=String(d.getDate()).padStart(2,'0'),mm=String(d.getMonth()+1).padStart(2,'0');
        var hh=String(d.getHours()).padStart(2,'0'),mi=String(d.getMinutes()).padStart(2,'0');
        return dd+'/'+mm+'/'+d.getFullYear()+' '+hh+':'+mi;
      }
      function fmtDeadlineDate(iso){
        var d=new Date(iso);if(isNaN(d.getTime()))return '';
        var s=d.getDate()+'/'+(d.getMonth()+1)+'/'+d.getFullYear();
        if(d.getHours()||d.getMinutes())s+=' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
        return s;
      }
      function fmtDeadlineLeft(ms){
        if(ms<=0)return 'Da het han';
        if(ms<24*3600*1000){var h=Math.max(1,Math.ceil(ms/(3600*1000)));return 'Con '+h+' gio nua se khoa'}
        var d=Math.ceil(ms/(24*3600*1000));
        return 'Con '+d+' ngay nua se khoa';
      }
      function reminderItems(){
        var items=[];
        /* Lộ trình chung không có deadline (Kem chốt 13/11) nên chặng không tạo
           mục nhắc đếm ngược/hết hạn nữa — chỉ còn nhắc bộ khảo sát (ann).
           Phần "Bạn còn X bài chưa làm" trong renderReminders vẫn đếm chặng đang mở. */
        items=items.concat(annReminderItems());
        items.sort(function(a,b){return a.ms-b.ms});
        return items;
      }
      function updateNotifyBadge(){
        var dot=document.getElementById('notifyDot');
        if(!dot)return;
        var n=reminderItems().filter(function(it){return it.urgent||it.expired}).length;
        if(n>0){dot.className='notify-badge';dot.textContent=n>9?'9+':String(n)}
        else{dot.className='notify-dot';dot.textContent=''}
      }
      function renderReminders(){
        var list=document.getElementById('reminderList');
        if(!list)return;
        var items=reminderItems();
        updateNotifyBadge();
        if(!items.length){
          var openLeft=0;
          var _rl=lessonsFor(primaryRoadmap());
          for(var i=0;i<_rl.length;i++){if(!commonLessonDone(i,primaryRoadmap())&&commonLessonOpen(i,primaryRoadmap()))openLeft++}
          if(openLeft===0){
            list.innerHTML='<div class="reminder-item"><div class="reminder-icon">\u2713</div><div><strong>Da hoan thanh het!</strong><p>Ban da lam xong tat ca cac bai dang mo. Fastie tu hao ve ban!</p></div></div>';
          }else{
            list.innerHTML='<button type="button" class="reminder-item" id="reminderGoRoute"><div class="reminder-icon">'+openLeft+'</div><div><strong>Ban con '+openLeft+' bai chua lam</strong><p>Cac bai nay chua co han nop — bam de mo Lo trinh lam ngay.</p></div></button>';
            var gr=document.getElementById('reminderGoRoute');
            if(gr)gr.addEventListener('click',function(){document.getElementById('reminderPanel').classList.remove('open');switchView('route');showDevScreen(primaryDevScreen())});
          }
          return;
        }
        list.innerHTML=items.map(function(it){
          if(it.expired){
            return '<div class="reminder-item expired"><div class="reminder-icon">\uD83D\uDD12</div><div><strong>'+escapeHtml(it.name)+' — Da het han</strong><p>'+(it.kind==='ann'?'Bo khao sat da khoa':'Bai da khoa')+' tu '+escapeHtml(fmtDeadlineDate(it.deadline))+'. Lien he Quan tri vien neu can mo lai.</p></div></div>';
          }
          var icon=it.urgent?'!':'\uD83D\uDD50';
          var attr=it.kind==='ann'?('data-ann="'+it.annId+'"'):('data-remind="'+it.idx+'"');
          return '<button type="button" class="reminder-item'+(it.urgent?' urgent':'')+'" '+attr+'><div class="reminder-icon">'+icon+'</div><div><strong>'+escapeHtml(it.name)+' — '+escapeHtml(fmtDeadlineLeft(it.ms))+'</strong><p>Het han '+escapeHtml(fmtDeadlineDate(it.deadline))+' \u00b7 Bam de lam bai ngay.</p></div></button>';
        }).join('');
        list.querySelectorAll('[data-remind]').forEach(function(el){
          el.addEventListener('click',function(){
            document.getElementById('reminderPanel').classList.remove('open');
            openCommonLesson(Number(el.getAttribute('data-remind')),el);
          });
        });
        list.querySelectorAll('[data-ann]').forEach(function(el){
          el.addEventListener('click',function(){
            document.getElementById('reminderPanel').classList.remove('open');
            openAnnDetail(el.getAttribute('data-ann'));
          });
        });
      }
      /* ============ Thông báo / Khảo sát (mục Thông báo/Truyền thông chung) ============ */
      /* Kem tự tạo thông báo + bộ câu hỏi; hết hạn thì đóng. XP +10/bộ, tính 1 lần.
         Làm lại được đến khi hết hạn, lấy điểm cao nhất. Toàn thể nhân sự đều làm được. */
      var annList=[],annLoaded=false,myAnnAttempts={};
      var annQuestionsCache={};
      var annAllAttempts=[];
      var annEditor=null;
      function annDeadlineMs(a){
        if(!a||!a.deadline)return null;
        var t=new Date(a.deadline).getTime();
        return isNaN(t)?null:t;
      }
      function annExpired(a){
        var ms=annDeadlineMs(a);
        return ms!==null&&ms<Date.now();
      }
      function annMyAttempt(a){
        return a?myAnnAttempts[a.id]||null:null;
      }
      function annScoredTotal(qs){
        var n=0;qs.forEach(function(q){if(q.correct_index!==null&&q.correct_index!==undefined)n++});return n;
      }
      /* Quy tac 8/10 cho bo Thong bao (Kem chot 23/11): bo co cau cham diem chi
         tinh dat khi diem >= 80% tong (10 cau -> 8); bo chi co cau hoi y kien thi
         nop la xong. Sau khi dat thi khoa, khong lam lai duoc nua. */
      function annPassed(a,att){
        att=att||annMyAttempt(a);if(!att)return false;
        if(!att.total)return true;
        return att.score>=passScoreFor(att.total);
      }
      function annReviewHTML(a,qs){
        var att=annMyAttempt(a);if(!att||!att.total)return null;
        var picks=att.answers;if(typeof picks==='string'){try{picks=JSON.parse(picks)}catch(e){picks=null}}
        if(!Array.isArray(picks))return null;
        var qs2=[],pk=[];
        qs.forEach(function(q,qi){
          if(q.correct_index===null||q.correct_index===undefined)return;
          qs2.push({q:'Câu '+(qi+1)+'. '+q.question,opts:q.options||[],answer:q.correct_index});
          pk.push(picks[qi]);
        });
        if(!qs2.length)return null;
        return attemptReviewHTML(qs2,pk);
      }
      function wireAnnReviewBtn(a,qs){
        var btn=document.getElementById('annReviewBtn');if(!btn)return;
        btn.addEventListener('click',async function(){
          var panel=document.getElementById('annReviewPanel');if(!panel)return;
          if(!panel.hidden){panel.hidden=true;btn.textContent='Xem lại bài làm';return;}
          var q=qs;if(!q){try{q=await loadAnnQuestions(a.id)}catch(e){q=null}}
          var h=q?annReviewHTML(a,q):null;
          panel.innerHTML=h||'<p class="rv-note">Chưa tải được chi tiết bài làm — kiểm tra mạng rồi thử lại.</p>';
          panel.hidden=false;btn.textContent='Ẩn bài làm ▾';
          panel.scrollIntoView({behavior:'smooth',block:'nearest'});
        });
      }
      function annLockKey(id){return 'fc-ann-lock:'+id;}
      function annReviewKey(id){return 'fc-ann-review:'+id;}
      function isAnnLocked(a){
        if(userRole==='admin')return false;
        var att=annMyAttempt(a);if(!att||annPassed(a,att))return false;
        var lock=lsGet(annLockKey(a.id));if(!lock)return false;
        var rev=lsGet(annReviewKey(a.id));
        return !rev||Number(rev)<Number(lock);
      }
      function annAbortCheck(a,qs){
        if(userRole==='admin')return false;
        var att=annMyAttempt(a);if(att&&annPassed(a,att))return false;
        var total=annScoredTotal(qs);if(!total)return false;
        var wrong=0;
        qs.forEach(function(q,qi){
          if(q.correct_index===null||q.correct_index===undefined)return;
          var s=document.querySelector('input[name="ann-q-'+qi+'"]:checked');
          if(s&&Number(s.value)!==q.correct_index)wrong++;
        });
        if(wrong>total-passScoreFor(total)){
          lsSet(annLockKey(a.id),String(Date.now()));
          showToast('Bạn đã sai '+(total-passScoreFor(total)+1)+' câu — hãy đọc lại thông báo rồi làm lại nhé');
          openAnnDetail(a.id);
          return true;
        }
        return false;
      }
      async function loadAnnouncements(){
        try{
          var res=await sb.from('announcements').select('id,title,body,created_by,created_at,is_open,deadline,xp_reward').order('created_at',{ascending:false});
          if(res.error)throw res.error;
          annList=res.data||[];
          if(currentUser){
            var at=await sb.from('announcement_attempts').select('announcement_id,answers,score,total,xp_earned,created_at,updated_at').eq('user_id',currentUser.id);
            if(!at.error)(at.data||[]).forEach(function(r){myAnnAttempts[r.announcement_id]=r});
          }
        }catch(e){annList=[];/* bảng chưa có (chưa chạy SQL v14) — hiện rỗng, không crash */}
        annLoaded=true;
        renderReminders();
      }
      async function loadAnnQuestions(annId){
        if(annQuestionsCache[annId])return annQuestionsCache[annId];
        var res=await sb.from('announcement_questions').select('id,question,options,correct_index,position').eq('announcement_id',annId).order('position',{ascending:true});
        if(res.error)throw res.error;
        var qs=(res.data||[]).map(function(r){return{id:r.id,question:r.question,options:r.options||[],correct_index:(r.correct_index===null||r.correct_index===undefined)?null:r.correct_index}});
        annQuestionsCache[annId]=qs;
        return qs;
      }
      function annStatusText(a){
        var att=annMyAttempt(a);
        if(!a.is_open)return 'Bản nháp — chưa mở';
        if(annExpired(a))return att?'Đã hết hạn · Bạn đã làm':'Đã hết hạn';
        if(att){if(!att.total)return 'Đã làm';return att.score>=passScoreFor(att.total)?('Đã đạt · '+att.score+'/'+att.total):('Chưa đạt · '+att.score+'/'+att.total);}
        return 'Đang mở';
      }
      function renderAnnList(){
        var box=document.getElementById('annBody');
        if(!box)return;
        if(!annLoaded){box.innerHTML='<p class="muted-center">Đang tải thông báo…</p>';return}
        var open=annList.filter(function(a){return a.is_open&&!annExpired(a)});
        var closed=annList.filter(function(a){return a.is_open&&annExpired(a)});
        /* bản nháp (is_open=false) chỉ Quản trị viên thấy trong mục quản trị, nhân sự không thấy */
        if(!open.length&&!closed.length){
          box.innerHTML='<p class="muted-center">Chưa có thông báo nào. Khi Ban Lãnh đạo có đợt truyền thông mới, thông báo và bộ khảo sát sẽ hiện ở đây.</p>';
          return;
        }
        var html='';
        if(open.length){
          html+='<h3 class="ann-group">Đang mở</h3>'+open.map(function(a){
            var att=annMyAttempt(a),ms=annDeadlineMs(a);
            var dl=ms?('<span class="ann-dl">'+escapeHtml(fmtDeadlineLeft(ms-Date.now()))+' · hết hạn '+escapeHtml(fmtDeadlineDate(a.deadline))+'</span>'):'<span class="ann-dl">Không hạn nộp</span>';
            return '<button type="button" class="ann-card" data-ann-open="'+a.id+'"><div class="ann-card-top"><strong>'+escapeHtml(a.title)+'</strong><span class="ann-badge open">'+escapeHtml(annStatusText(a))+'</span></div><p>'+escapeHtml((a.body||'').slice(0,140))+((a.body||'').length>140?'…':'')+'</p>'+dl+'</button>';
          }).join('');
        }
        if(closed.length){
          html+='<h3 class="ann-group">Đã hết hạn</h3>'+closed.map(function(a){
            return '<button type="button" class="ann-card closed" data-ann-open="'+a.id+'"><div class="ann-card-top"><strong>'+escapeHtml(a.title)+'</strong><span class="ann-badge expired">Đã hết hạn</span></div><p>'+escapeHtml((a.body||'').slice(0,140))+((a.body||'').length>140?'…':'')+'</p><span class="ann-dl">Hết hạn '+escapeHtml(fmtDeadlineDate(a.deadline))+'</span></button>';
          }).join('');
        }
        box.innerHTML=html;
        box.querySelectorAll('[data-ann-open]').forEach(function(el){
          el.addEventListener('click',function(){openAnnDetail(el.getAttribute('data-ann-open'))});
        });
      }
      function openAnnView(){
        switchView('ann');
        renderAnnList();
      }
      async function openAnnDetail(annId){
        switchView('ann');
        var box=document.getElementById('annBody');
        if(!box)return;
        var a=null;annList.forEach(function(x){if(x.id===annId)a=x});
        if(!a){renderAnnList();return}
        var att=annMyAttempt(a);
        var backBtn='<button type="button" class="btn-ghost ann-back" id="annBack">← Quay lại danh sách</button>';
        var bodyHtml='<p class="ann-body">'+escapeHtml(a.body||'').replace(/\n/g,'<br>')+'</p>';
        var annTestMode=userRole==='admin'&&(!a.is_open||annExpired(a)); /* QTV xem thử bộ đã đóng/hết hạn: làm được nhưng không lưu, không cộng XP (Kem chốt 09/11) */
        if(!annTestMode&&(!a.is_open||annExpired(a))){
          /* đã đóng / hết hạn: chỉ xem nội dung + kết quả cũ (nếu đã làm) */
          box.innerHTML=backBtn+'<div class="ann-detail"><div class="ann-head-card"><h3>'+escapeHtml(a.title)+'</h3>'+bodyHtml+'<p class="ann-closed-note">Bộ khảo sát này '+(annExpired(a)?'đã hết hạn':'đang đóng')+' nên không làm bài được nữa.'+(att?' Bạn đã làm: '+(att.total?att.score+'/'+att.total:'đã gửi')+' · +'+(att.xp_earned||0)+' XP.':'')+'</p></div>'+(att&&annPassed(a,att)&&att.total?'<button type="button" class="btn-secondary" id="annReviewBtn" style="margin-top:8px">Xem lại bài làm</button><div class="attempt-review" id="annReviewPanel" hidden></div>':'')+'</div>';
          document.getElementById('annBack').addEventListener('click',renderAnnList);
          wireAnnReviewBtn(a,null);
          return;
        }
        box.innerHTML='<p class="muted-center">Đang tải bộ câu hỏi…</p>';
        var qs;
        try{qs=await loadAnnQuestions(annId)}catch(e){box.innerHTML=backBtn+'<p class="muted-center">Chưa tải được bộ câu hỏi — kiểm tra mạng rồi thử lại.</p>';document.getElementById('annBack').addEventListener('click',renderAnnList);return}
        if(!qs.length){
          box.innerHTML=backBtn+'<div class="ann-detail"><div class="ann-head-card"><h3>'+escapeHtml(a.title)+'</h3>'+bodyHtml+'<p class="ann-closed-note">Thông báo này chưa có câu hỏi khảo sát.</p></div></div>';
          document.getElementById('annBack').addEventListener('click',renderAnnList);
          return;
        }
        var html=backBtn+'<div class="ann-detail"><div class="ann-head-card"><h3>'+escapeHtml(a.title)+'</h3>';
        var ms=annDeadlineMs(a);
        if(ms)html+='<p class="ann-dl">'+escapeHtml(fmtDeadlineLeft(ms-Date.now()))+' · hết hạn '+escapeHtml(fmtDeadlineDate(a.deadline))+'</p>';
        html+=bodyHtml;
        if(att)html+='<p class="ann-done-note">'+(!att.total?'Bạn đã gửi khảo sát này.':annPassed(a,att)?('Bạn đã đạt '+att.score+'/'+att.total+' — bộ này đã khóa, không làm lại được.'):'Điểm cao nhất: '+att.score+'/'+att.total+' (chưa đạt '+passScoreFor(att.total)+'/'+att.total+') — đọc lại thông báo rồi làm lại nhé.')+'</p>';
        if(annTestMode)html+='<p class="ann-closed-note">Bạn đang xem thử với quyền QTV — bộ này '+(annExpired(a)?'đã hết hạn':'đang đóng')+'. Bài làm thử không được lưu và không cộng XP.</p>';
        html+='</div><div id="annQuiz">'+qs.map(function(q,qi){
          return '<div class="ann-q"><p class="ann-q-text"><strong>Câu '+(qi+1)+'.</strong> '+escapeHtml(q.question)+' <span class="ann-req">*</span>'+(q.correct_index===null?' <span class="ann-opinion">(câu hỏi ý kiến)</span>':'')+'</p>'+
            q.options.map(function(op,oi){
              return '<label class="ann-opt"><input type="radio" name="ann-q-'+qi+'" value="'+oi+'"> <span>'+escapeHtml(String.fromCharCode(65+oi))+'. '+escapeHtml(op)+'</span></label>';
            }).join('')+'</div>';
        }).join('')+'</div>'+
        '<p class="ann-progress" id="annProgress"></p>'+
        '<button type="button" class="btn-primary" id="annSubmit"'+(att&&annPassed(a,att)?' disabled':'')+'>'+(att?(annPassed(a,att)?'Đã đạt — không làm lại được':isAnnLocked(a)?'Đọc lại thông báo để làm lại':'Nộp lại bài'):'Nộp bài')+'</button>'+
        (att&&!annPassed(a,att)&&isAnnLocked(a)?'<button type="button" class="btn-primary" id="annReread" style="margin-top:8px">Tôi đã đọc kỹ thông báo — làm lại</button>':'')+
        '<button type="button" class="btn-secondary" id="annReviewBtn" style="margin-top:8px"'+(att&&annPassed(a,att)&&att.total?'':' hidden')+'>Xem lại bài làm</button>'+
        '<div class="attempt-review" id="annReviewPanel" hidden></div>'+
        '<div id="annResult" style="margin-top:12px"></div></div>';
        box.innerHTML=html;
        document.getElementById('annBack').addEventListener('click',renderAnnList);
        if(att&&!annPassed(a,att)&&isAnnLocked(a)){box.querySelectorAll('#annQuiz input[type="radio"]').forEach(function(r){r.disabled=true;});var _sb=document.getElementById('annSubmit');if(_sb)_sb.disabled=true;}
        var updateProg=function(){
          var answered=0;
          qs.forEach(function(q,qi){if(box.querySelector('input[name="ann-q-'+qi+'"]:checked'))answered++});
          var p=document.getElementById('annProgress');
          if(p)p.textContent='Đã trả lời '+answered+'/'+qs.length+' câu';
        };
        box.querySelectorAll('input[type="radio"]').forEach(function(r){r.addEventListener('change',function(){updateProg();annAbortCheck(a,qs)})});
        updateProg();
        document.getElementById('annSubmit').addEventListener('click',function(){submitAnnSurvey(a,qs)});
        wireAnnReviewBtn(a,qs);
        var _ar=document.getElementById('annReread');if(_ar)_ar.addEventListener('click',function(){lsSet(annReviewKey(a.id),String(Date.now()));openAnnDetail(a.id);});
      }
      async function submitAnnSurvey(a,qs){
        var box=document.getElementById('annBody');
        if(!box||!currentUser)return;
        var answers=[],missing=false;
        qs.forEach(function(q,qi){
          var sel=box.querySelector('input[name="ann-q-'+qi+'"]:checked');
          if(!sel){missing=true;answers.push(null)}
          else answers.push(Number(sel.value));
        });
        if(missing){showToast('Bạn còn câu chưa trả lời — trả lời hết rồi nộp nhé');return}
        var total=annScoredTotal(qs),score=0;
        qs.forEach(function(q,qi){if(q.correct_index!==null&&answers[qi]===q.correct_index)score++});
        var prev=annMyAttempt(a);
        var sameTotal=prev&&prev.total===total;
        var _pass=total>0?score>=passScoreFor(total):true;
        var xp;
        if(total===0){xp=prev?prev.xp_earned:(a.xp_reward||10);}
        else if(_pass){xp=(prev&&prev.xp_earned>0)?prev.xp_earned:(a.xp_reward||10);}
        else{xp=0;}
        var bestScore=(prev&&sameTotal)?Math.max(prev.score,score):score;
        var bestAnswers=(prev&&sameTotal&&prev.score>score)?prev.answers:answers;
        var row={user_id:currentUser.id,announcement_id:a.id,answers:bestAnswers,score:bestScore,total:total,xp_earned:xp,updated_at:new Date().toISOString()};
        var btn=document.getElementById('annSubmit');
        if(btn)btn.disabled=true;
        var testMode=userRole==='admin'&&(!a.is_open||annExpired(a)); /* QTV xem thử bộ đã đóng/hết hạn: chỉ hiện điểm, không lưu, không cộng XP */
        if(testMode){
          var resBox=document.getElementById('annResult');
          if(resBox)resBox.innerHTML='<div class="ann-result"><strong>'+(total?('Số điểm của bạn: '+score+'/'+total):'Đã gửi khảo sát!')+'</strong><p>Chế độ xem thử của QTV — bài làm không được lưu và không cộng XP.</p></div>';
          if(btn)btn.textContent='Đã nộp (xem thử)';
          return;
        }
        if(prev&&annPassed(a,prev)){showToast('Bạn đã đạt bộ này rồi');if(btn)btn.disabled=false;return;}
        if(isAnnLocked(a)){showToast('Hãy đọc lại thông báo trước khi làm lại');if(btn)btn.disabled=false;return;}
        try{
          var res=await sb.from('announcement_attempts').upsert(row,{onConflict:'user_id,announcement_id'});
          if(res.error)throw res.error;
          myAnnAttempts[a.id]={announcement_id:a.id,answers:bestAnswers,score:bestScore,total:total,xp_earned:xp,created_at:(prev&&prev.created_at)||new Date().toISOString(),updated_at:row.updated_at};
          var _arb2=document.getElementById('annReviewBtn');if(_arb2&&total>0&&_pass)_arb2.hidden=false;
          if(total>0&&!_pass)lsSet(annLockKey(a.id),String(Date.now()));
          var resBox=document.getElementById('annResult');
          var first=!prev;
          var xpNew=xp>0&&!(prev&&prev.xp_earned>0);
          if(resBox){
            resBox.innerHTML='<div class="ann-result"><strong>'+(total?('Số điểm của bạn: '+score+'/'+total+(bestScore>score?' · cao nhất: '+bestScore+'/'+total:'')):'Đã gửi khảo sát!')+'</strong><p>'+
              (total===0?'Cảm ơn bạn đã gửi khảo sát!':
                _pass?((xpNew?'+'+xp+' XP — đã cộng vào tổng XP của bạn. ':'XP đã cộng từ lần làm đầu. ')+'Bộ này đã đạt, không làm lại được.'+((bestScore===total&&total>0)?' Hoàn hảo!':'')):
                'Chưa đạt '+passScoreFor(total)+'/'+total+' — hãy đọc lại thông báo rồi làm lại nhé.')+
              '</p>'+(total>0&&!_pass?'<button type="button" class="btn-primary" id="annReread" style="margin-top:8px">Tôi đã đọc kỹ thông báo — làm lại</button>':'')+'</div>';
            var _rr=document.getElementById('annReread');
            if(_rr)_rr.addEventListener('click',function(){lsSet(annReviewKey(a.id),String(Date.now()));openAnnDetail(a.id);});
          }
          if(btn)btn.textContent=_pass?(total===0?'Đã gửi khảo sát':'Đã đạt — không làm lại được'):'Đọc lại thông báo để làm lại';
          await refreshMyStats(); /* refreshMyStats đã gọi renderReminders() */
        }catch(e){
          showToast('Chưa nộp được — kiểm tra mạng rồi thử lại');
          if(btn)btn.disabled=false;
        }
      }
      function annReminderItems(){
        var items=[];
        if(!annLoaded)return items;
        annList.forEach(function(a){
          if(!a.is_open)return; /* bản nháp không nhắc */
          var _att=annMyAttempt(a);if(_att&&annPassed(a,_att))return; /* đã đạt thì không nhắc; chưa đạt vẫn nhắc tới hạn */
          var ms=annDeadlineMs(a);
          if(ms===null)return;
          var left=ms-Date.now();
          items.push({kind:'ann',annId:a.id,name:a.title,deadline:a.deadline,ms:left,expired:left<=0,urgent:left>0&&left<=URGENT_DAYS*24*3600*1000});
        });
        return items;
      }
      /* ============ Quản trị: Thông báo / Khảo sát ============ */
      async function renderAnnAdmin(){
        var box=document.getElementById('annTable');
        if(!box||userRole!=='admin')return;
        var nb=document.getElementById('annNewBtn');
        if(nb&&!nb._wired){nb._wired=true;nb.addEventListener('click',function(){openAnnEditor(null)})}
        if(!annLoaded){box.innerHTML='<p class="muted-center">Đang tải thông báo…</p>';return}
        try{
          var res=await sb.from('announcement_attempts').select('announcement_id,user_id');
          if(!res.error)annAllAttempts=res.data||[];
        }catch(e){annAllAttempts=[]}
        if(!annList.length){
          box.innerHTML='<p class="muted-center">Chưa có thông báo nào — bấm “+ Tạo thông báo mới” để tạo đợt đầu tiên.</p>';
          return;
        }
        box.innerHTML='<div class="pt-wrap"><table class="pt-table"><thead><tr><th>Thông báo</th><th>Trạng thái</th><th>Hạn nộp</th><th>Đã làm</th><th></th></tr></thead><tbody>'+
          annList.map(function(a){
            var done={};annAllAttempts.forEach(function(r){if(r.announcement_id===a.id)done[r.user_id]=1});
            var nDone=Object.keys(done).length;
            var st=!a.is_open?'Bản nháp':annExpired(a)?'Đã hết hạn':'Đang mở';
            var dl=a.deadline?escapeHtml(fmtDeadlineDate(a.deadline)):'Không hạn';
            return '<tr><td><strong>'+escapeHtml(a.title)+'</strong><br><span style="color:var(--muted);font-size:12px">'+escapeHtml((a.body||'').slice(0,80))+'</span></td>'+
              '<td style="font-size:13px;font-weight:600">'+st+'</td>'+
              '<td style="font-size:13px">'+dl+'</td>'+
              '<td style="font-size:13px;font-weight:600">'+nDone+' người</td>'+
              '<td style="white-space:nowrap"><button type="button" class="restore-btn" data-ann-edit="'+a.id+'">Sửa</button> <button type="button" class="restore-btn" data-ann-results="'+a.id+'">Kết quả</button> <button type="button" class="restore-btn" data-ann-del="'+a.id+'">Xoá</button></td></tr>';
          }).join('')+'</tbody></table></div>';
        box.querySelectorAll('[data-ann-edit]').forEach(function(b){b.addEventListener('click',function(){openAnnEditor(b.getAttribute('data-ann-edit'))})});
        box.querySelectorAll('[data-ann-results]').forEach(function(b){b.addEventListener('click',function(){renderAnnResults(b.getAttribute('data-ann-results'))})});
        box.querySelectorAll('[data-ann-del]').forEach(function(b){b.addEventListener('click',function(){deleteAnn(b.getAttribute('data-ann-del'))})});
      }
      async function openAnnEditor(annId){
        var ed=document.getElementById('annEditor');
        var rs=document.getElementById('annResults');
        if(!ed)return;
        if(rs)rs.hidden=true;
        ed.hidden=false;
        if(annId){
          var a=null;annList.forEach(function(x){if(x.id===annId)a=x});
          if(!a){ed.hidden=true;return}
          var qs=await loadAnnQuestions(annId);
          annEditor={id:a.id,title:a.title,body:a.body||'',is_open:!!a.is_open,deadline:deadlineIsoToInput(a.deadline),questions:qs.map(function(q){return{question:q.question,options:q.options.slice(),correct_index:q.correct_index}})};
          if(!annEditor.questions.length)annEditor.questions.push({question:'',options:['','','',''],correct_index:0});
        }else{
          annEditor={id:null,title:'',body:'',is_open:true,deadline:'',questions:[{question:'',options:['','','',''],correct_index:0}]};
        }
        renderAnnEditor();
        ed.scrollIntoView({behavior:'smooth',block:'start'});
      }
      function renderAnnEditor(){
        var ed=document.getElementById('annEditor');
        if(!ed||!annEditor)return;
        var e=annEditor;
        var html='<div class="ann-editor"><h3>'+(e.id?'Sửa thông báo':'Tạo thông báo mới')+'</h3>'+
          '<label class="ann-label">Tiêu đề *<input type="text" id="annEdTitle" value="'+escapeHtml(e.title)+'" placeholder="VD: Nhắc lại quy tắc 4C — đợt tháng 11"></label>'+
          '<label class="ann-label">Nội dung thông báo<textarea id="annEdBody" rows="4" placeholder="Nội dung nhân sự cần đọc trước khi làm khảo sát…">'+escapeHtml(e.body)+'</textarea></label>'+
          '<div class="ann-ed-row"><label class="ann-check"><input type="checkbox" id="annEdOpen"'+(e.is_open?' checked':'')+'> Mở (nhân sự thấy và làm được)</label>'+
          '<label class="ann-label" style="flex:1">Hạn nộp<input type="text" id="annEdDeadline" class="ls-date" inputmode="numeric" maxlength="16" autocomplete="off" placeholder="dd/mm/yyyy HH:MM" value="'+escapeHtml(e.deadline)+'"></label></div>'+
          '<p class="perm-sub">Bỏ tick “Mở” = bản nháp, nhân sự không thấy. Hạn nộp: nhập dd/mm/yyyy, thêm giờ nếu muốn khóa đúng giờ (ví dụ 12/11/2026 17:00 thì đúng 17:00 hôm đó sẽ khóa). Không nhập giờ thì tính đến cuối ngày (23:59). Để trống hạn nộp là không giới hạn.</p>'+
          '<h4>Câu hỏi khảo sát ('+e.questions.length+')</h4>'+
          e.questions.map(function(q,qi){
            return '<div class="ann-q-edit"><div class="ann-q-edit-head"><strong>Câu '+(qi+1)+'</strong><button type="button" class="restore-btn" data-ann-rmq="'+qi+'">Xoá câu</button></div>'+
              '<input type="text" class="ann-q-text-input" data-ann-q="'+qi+'" value="'+escapeHtml(q.question)+'" placeholder="Nhập câu hỏi…">'+
              q.options.map(function(op,oi){
                return '<label class="ann-opt-edit"><input type="radio" name="ann-ed-correct-'+qi+'" value="'+oi+'"'+(q.correct_index===oi?' checked':'')+'> <span>'+String.fromCharCode(65+oi)+'.</span><input type="text" data-ann-opt="'+qi+'-'+oi+'" value="'+escapeHtml(op)+'" placeholder="Đáp án '+String.fromCharCode(65+oi)+'"></label>';
              }).join('')+
              '<label class="ann-opinion-check"><input type="checkbox" data-ann-opinion="'+qi+'"'+(q.correct_index===null?' checked':'')+'> Câu hỏi ý kiến — không chấm điểm (không có đáp án đúng)</label></div>';
          }).join('')+
          '<div style="margin:10px 0"><button type="button" class="btn-ghost" id="annAddQ">+ Thêm câu hỏi</button></div>'+
          '<div class="pt-save-row"><button type="button" class="btn-primary" id="annSave">Lưu thông báo</button><button type="button" class="btn-ghost" id="annCancel">Huỷ</button><span id="annEdMsg" style="font-size:13px;color:var(--muted);font-weight:600"></span></div></div>';
        ed.innerHTML=html;
        document.getElementById('annEdTitle').addEventListener('input',function(ev){annEditor.title=ev.target.value});
        document.getElementById('annEdBody').addEventListener('input',function(ev){annEditor.body=ev.target.value});
        document.getElementById('annEdOpen').addEventListener('change',function(ev){annEditor.is_open=ev.target.checked});
        document.getElementById('annEdDeadline').addEventListener('change',function(ev){
          var v=(ev.target.value||'').trim();
          if(v&&!isValidDeadlineInput(v)){showToast('Ngày không hợp lệ — nhập theo dạng dd/mm/yyyy, thêm giờ nếu muốn khóa đúng giờ (ví dụ 12/11/2026 17:00)');ev.target.value=annEditor.deadline||'';return}
          if(v){v=normalizeDeadlineInput(v);ev.target.value=v}
          annEditor.deadline=v;
        });
        ed.querySelectorAll('[data-ann-q]').forEach(function(inp){inp.addEventListener('input',function(){annEditor.questions[Number(inp.getAttribute('data-ann-q'))].question=inp.value})});
        ed.querySelectorAll('[data-ann-opt]').forEach(function(inp){inp.addEventListener('input',function(){var p=inp.getAttribute('data-ann-opt').split('-');annEditor.questions[Number(p[0])].options[Number(p[1])]=inp.value})});
        ed.querySelectorAll('input[type="radio"][name^="ann-ed-correct-"]').forEach(function(r){r.addEventListener('change',function(){var qi=Number(r.name.replace('ann-ed-correct-',''));annEditor.questions[qi].correct_index=Number(r.value);var cb=ed.querySelector('[data-ann-opinion="'+qi+'"]');if(cb)cb.checked=false})});
        ed.querySelectorAll('[data-ann-opinion]').forEach(function(cb){cb.addEventListener('change',function(){
          var qi=Number(cb.getAttribute('data-ann-opinion'));
          if(cb.checked){annEditor.questions[qi].correct_index=null;ed.querySelectorAll('input[name="ann-ed-correct-'+qi+'"]').forEach(function(r){r.checked=false})}
          else{annEditor.questions[qi].correct_index=0;var first=ed.querySelector('input[name="ann-ed-correct-'+qi+'"][value="0"]');if(first)first.checked=true}
        })});
        ed.querySelectorAll('[data-ann-rmq]').forEach(function(b){b.addEventListener('click',function(){annEditor.questions.splice(Number(b.getAttribute('data-ann-rmq')),1);renderAnnEditor()})});
        document.getElementById('annAddQ').addEventListener('click',function(){annEditor.questions.push({question:'',options:['','','',''],correct_index:0});renderAnnEditor()});
        document.getElementById('annCancel').addEventListener('click',function(){annEditor=null;ed.hidden=true});
        document.getElementById('annSave').addEventListener('click',saveAnnEditor);
      }
      async function saveAnnEditor(){
        var e=annEditor;if(!e)return;
        var msg=document.getElementById('annEdMsg');
        if(!e.title.trim()){showToast('Nhập tiêu đề thông báo');return}
        var qs=e.questions.map(function(q){return{question:String(q.question||'').trim(),options:(q.options||[]).map(function(o){return String(o||'').trim()}),correct_index:q.correct_index}}).filter(function(q){return q.question});
        for(var i=0;i<qs.length;i++){
          if(qs[i].options.length!==4||qs[i].options.some(function(o){return !o})){showToast('Câu '+(i+1)+' cần đủ 4 đáp án (A–D) — điền hết rồi lưu nhé');return}
        }
        if(!qs.length){showToast('Thêm ít nhất 1 câu hỏi rồi lưu nhé');return}
        var btn=document.getElementById('annSave');
        if(btn)btn.disabled=true;
        if(msg)msg.textContent='Đang lưu…';
        try{
          var payload={title:e.title.trim(),body:e.body.trim(),is_open:!!e.is_open,deadline:deadlineInputToIso(e.deadline),xp_reward:10};
          var annId=e.id;
          if(annId){
            var up=await sb.from('announcements').update(payload).eq('id',annId);
            if(up.error)throw up.error;
          }else{
            payload.created_by=currentUser?currentUser.id:null;
            var ins=await sb.from('announcements').insert(payload).select('id').single();
            if(ins.error)throw ins.error;
            annId=ins.data.id;
          }
          var del=await sb.from('announcement_questions').delete().eq('announcement_id',annId);
          if(del.error)throw del.error;
          var rows=qs.map(function(q,qi){return{announcement_id:annId,position:qi,question:q.question,options:q.options,correct_index:q.correct_index}});
          var iq=await sb.from('announcement_questions').insert(rows);
          if(iq.error)throw iq.error;
          delete annQuestionsCache[annId];
          annEditor=null;
          document.getElementById('annEditor').hidden=true;
          await loadAnnouncements();
          renderAnnAdmin();
          showToast('Đã lưu thông báo');
        }catch(err){
          showToast('Chưa lưu được — kiểm tra lại rồi thử lại');
          if(btn)btn.disabled=false;
          if(msg)msg.textContent='';
        }
      }
      async function deleteAnn(annId){
        var a=null;annList.forEach(function(x){if(x.id===annId)a=x});
        if(!a)return;
        if(!confirm('Xoá thông báo “'+a.title+'”?\nTất cả câu hỏi và bài làm của thông báo này cũng sẽ bị xoá.'))return;
        try{
          var res=await sb.from('announcements').delete().eq('id',annId);
          if(res.error)throw res.error;
          delete annQuestionsCache[annId];
          await loadAnnouncements();
          renderAnnAdmin();
          showToast('Đã xoá thông báo');
        }catch(e){showToast('Chưa xoá được — thử lại sau')}
      }
      async function renderAnnResults(annId){
        var box=document.getElementById('annResults');
        var ed=document.getElementById('annEditor');
        if(!box)return;
        if(ed)ed.hidden=true;
        box.hidden=false;
        var a=null;annList.forEach(function(x){if(x.id===annId)a=x});
        if(!a){box.hidden=true;return}
        box.innerHTML='<h3>Kết quả — '+escapeHtml(a.title)+'</h3><p class="muted-center">Đang tải kết quả…</p>';
        try{
          var res=await sb.from('announcement_attempts').select('user_id,score,total,xp_earned,created_at,updated_at').eq('announcement_id',annId).order('updated_at',{ascending:false});
          if(res.error)throw res.error;
          var rows=res.data||[];
          var profs=await sb.from('profiles').select('id,full_name,department,employee_code');
          var pmap={};(profs.data||[]).forEach(function(p){pmap[p.id]=p});
          var closeBtn='<button type="button" class="btn-ghost" id="annResClose">Đóng</button>';
          if(!rows.length){
            box.innerHTML='<h3>Kết quả — '+escapeHtml(a.title)+'</h3><p class="muted-center">Chưa có ai làm bộ này.</p>'+closeBtn;
          }else{
            box.innerHTML='<h3>Kết quả — '+escapeHtml(a.title)+' ('+rows.length+' người đã làm)</h3><div class="pt-wrap"><table class="pt-table"><thead><tr><th>Nhân sự</th><th>Điểm</th><th>XP</th><th>Làm lúc</th></tr></thead><tbody>'+
              rows.map(function(r){
                var p=pmap[r.user_id]||{};
                return '<tr><td><strong>'+escapeHtml(p.full_name||'—')+'</strong><br><span style="color:var(--muted);font-size:12px">'+escapeHtml(p.department||'')+' · '+escapeHtml(p.employee_code||'')+'</span></td><td style="font-weight:600">'+(r.total?r.score+'/'+r.total:'Đã gửi')+'</td><td>'+(r.xp_earned||0)+' XP</td><td style="font-size:13px">'+escapeHtml(fmtDeadlineDate(r.updated_at||r.created_at))+'</td></tr>';
              }).join('')+'</tbody></table></div>'+closeBtn;
          }
          document.getElementById('annResClose').addEventListener('click',function(){box.hidden=true});
        }catch(e){
          box.innerHTML='<h3>Kết quả — '+escapeHtml(a.title)+'</h3><p class="muted-center">Chưa tải được kết quả — thử lại sau.</p><button type="button" class="btn-ghost" id="annResClose">Đóng</button>';
          document.getElementById('annResClose').addEventListener('click',function(){box.hidden=true});
        }
      }
      /* Lộ trình chung Khối Cửa hàng (Kem chốt 16/11): Chặng 3 đổi tên "Chính sách - Phúc lợi",
         bấm vào hiện 3 mục nhỏ theo vị trí (Thu ngân / Tư vấn / Kỹ thuật) + Thưởng chung Cửa hàng. */
      var COMMON_LESSONS=[
        {id:'khao-sat-module-01',name:'Chào mừng đến với FASTCARE',desc:'Văn hoá, lịch sử hình thành · +10 XP',kind:'deck'},
        {id:'quy-dinh-noi-quy',name:'Quy định - Nội quy',desc:'Đồng phục, Công/Ca & Tác phong — Khối Cửa hàng.',kind:'khong'},
        {id:'phuc-loi',name:'Chính sách - Phúc lợi',desc:'Chính sách lương thưởng theo vị trí + thưởng Phản hồi cam.',kind:'phucloi'},
        {id:'quy-tac-4c-5s',name:'Quy tắc 4C',desc:'Văn hoá 4C — Nội bộ & Khách hàng · +20 XP',kind:'lesson4c'},
        {id:'muoi-hai-khong',name:'Quy định 4 Không và 12 Không tại FASTCARE',desc:'12 Không nội bộ + 4 Không với khách hàng.',kind:'khong'}
      ];
      /* Lộ trình chung Khối Văn phòng (Kem chốt 16/11, sua 18/11): Chặng 1/2 giống Cửa hàng;
         Chặng 3 = Văn hoá 4C nội bộ (5 slide); Chặng 4 = 12 Không (không có 4 Không với
         khách hàng). Chặng 3/4 Văn phòng tính bằng xem xong deck (chưa có quiz riêng).
         Chặng 3 Phúc lợi (Công đoàn) BO 18/11 — slide van trong bundle (C3_SLIDES[0,5)),
         khong xoa, de khoi phuc khi Kem can. */
      var OFFICE_LESSONS=[
        {id:'khao-sat-module-01',name:'Chào mừng đến với FASTCARE',desc:'Văn hoá, lịch sử hình thành · +10 XP',kind:'deck'},
        {id:'quy-dinh-noi-quy',name:'Quy định - Nội quy',desc:'Đồng phục, Công/Ca & Tác phong — Khối Văn phòng.',kind:'khong'},
        {id:'van-hoa-4c-noi-bo',name:'Văn hoá 4C',desc:'Văn hoá 4C nội bộ — 5 slide.',kind:'lesson4c-office'},
        {id:'muoi-hai-khong',name:'12 Không',desc:'12 điều không được làm trong nội bộ.',kind:'khong-office'}
      ];
      function lessonsFor(rm){return rm==='office'?OFFICE_LESSONS:COMMON_LESSONS}
      function activeRoadmap(){return devScreen==='common-office'?'office':'store'}
      function primaryRoadmap(){return detectUserBlock()==='vanphong'?'office':'store'}
      function primaryDevScreen(){return primaryRoadmap()==='office'?'common-office':'common'}
      function bestScoreFor(lessonId){
        var best=0;
        (myQuizAttempts||[]).forEach(function(a){if(a.lesson_id===lessonId&&(a.score||0)>best)best=a.score||0;});
        return best;
      }
      function hasAttemptFor(lessonId){
        return (myQuizAttempts||[]).some(function(a){return a.lesson_id===lessonId;});
      }
      /* Quy tac dat 8/10 (Kem chot 23/11/2026): moi bai Lo trinh + game + Thong bao
         chi tinh hoan thanh khi dat >= 8/10; XP lay theo diem cao nhat DA DAT. */
      var PASS_SCORE=8;var PASS_RATIO=0.8;
      function passScoreFor(total){return Math.ceil((total||10)*PASS_RATIO);}
      function lessonPassed(lessonId,total){return bestScoreFor(lessonId)>=passScoreFor(total||10);}
      function bestPassScoreFor(lessonId,total){
        var p=passScoreFor(total||10),b=0;
        myQuizAttempts.forEach(function(a){if(a.lesson_id===lessonId&&a.score>=p&&a.score>b)b=a.score});
        return b;
      }
      function xpDeltaFor(lessonId,score,total){
        total=total||10;
        if(score<passScoreFor(total))return 0; /* rot thi khong cong XP */
        return Math.max(0,score-bestPassScoreFor(lessonId,total));
      }
      /* Khoa lam lai: rot -> phai xem het deck moi duoc lam lai (localStorage, theo user). */
      function lsGet(k){try{return window.localStorage?window.localStorage.getItem(k):null}catch(e){return null}}
      function lsSet(k,v){try{if(window.localStorage)window.localStorage.setItem(k,v)}catch(e){}}
      function lsDel(k){try{if(window.localStorage)window.localStorage.removeItem(k)}catch(e){}}
      function setReviewLock(lessonId){lsSet('fc-lock:'+lessonId,String(Date.now()));lsDel('fc-seen:'+lessonId);lsDel('fc-deckdone:'+lessonId);/* khoa lam lai: xoa ca trang thai "da xem het deck" — neu khong, khi lock va deckdone cung 1 mili-giay thi isQuizLocked tra ve false va khoa bi vo hieu (test Laptop I3 bat duoc). Rot thi phai xem lai het deck tu dau. */}
      function isQuizLocked(lessonId){
        if(userRole==='admin')return false;
        if(bestScoreFor(lessonId)>=passScoreFor(10))return false;
        var lock=lsGet('fc-lock:'+lessonId);if(!lock)return false;
        var done=lsGet('fc-deckdone:'+lessonId);
        return !done||Number(done)<Number(lock);
      }
      /* Ghi nhan da xem tung slide; xem het deck thi mo khoa lam lai. */
      function deckSeen(deckKey,idx,total){
        if(!total||total<=0)return false;
        var raw=lsGet('fc-seen:'+deckKey),seen={};
        try{seen=JSON.parse(raw||'{}')}catch(e){seen={}}
        var wasComplete=Object.keys(seen).length>=total; /* rot -> setReviewLock da xoa seen, xem lai tu dau */
        seen['s'+idx]=1;
        lsSet('fc-seen:'+deckKey,JSON.stringify(seen));
        if(!wasComplete&&Object.keys(seen).length>=total){
          lsSet('fc-deckdone:'+deckKey,String(Date.now()));
          if(deckKey===LESSON_ID||deckKey==='van-hoa-4c-noi-bo'){
            lsSet('fc-deckdone:mini-game-vuot-ai-4c',String(Date.now()));
            lsSet('fc-deckdone:mini-game-chay-cung-fastie',String(Date.now()));
          }
          if(lsGet('fc-lock:'+deckKey)){showToast('Đã xem hết bài học — làm lại được rồi!');syncQuizButtonFor(deckKey);}
          return true;
        }
        return false;
      }
      var MY_REVIEW_BTN={submitSurvey:'reviewSurvey',submitSurvey2:'reviewSurvey2',submitSurvey2Office:'reviewSurvey2Office',submitSurvey3ThuNgan:'reviewSurvey3ThuNgan',submitSurvey3TuVan:'reviewSurvey3TuVan',submitSurvey3ThuongChung:'reviewSurvey3ThuongChung',submitSurvey5:'reviewSurvey5'};
      var MY_REVIEW_SET={submitSurvey:'sq',submitSurvey2:'sq2',submitSurvey2Office:'sq2o',submitSurvey3ThuNgan:'sq3tn',submitSurvey3TuVan:'sq3tv',submitSurvey3ThuongChung:'sq3tc',submitSurvey5:'sq5'};
      function syncQuizButton(lessonId,btnId){
        var b=document.getElementById(btnId);if(!b)return;
        var best=bestPassScoreFor(lessonId,10);
        var rb=document.getElementById(MY_REVIEW_BTN[btnId]);if(rb){rb.hidden=!latestPassedQuizAttempt(lessonId,MY_REVIEW_SET[btnId]);}
        if(best>0){b.disabled=false;b.textContent=best+'/10';b.dataset.done='1';return;}
        delete b.dataset.done;
        if(hasAttemptFor(lessonId)){b.textContent=isQuizLocked(lessonId)?'Xem lại bài học →':'Nộp lại bài';}
        else{b.textContent='Nộp bài';}
      }
      function syncQuizButtonFor(lessonId){
        var map={};map[SURVEY_ID]=['submitSurvey'];map[SURVEY2_ID]=['submitSurvey2','submitSurvey2Office'];map[SURVEY3_THU_NGAN_ID]=['submitSurvey3ThuNgan'];map[SURVEY3_TU_VAN_ID]=['submitSurvey3TuVan'];map[SURVEY3_THUONG_CHUNG_ID]=['submitSurvey3ThuongChung'];map[SURVEY5_ID]=['submitSurvey5'];map[LAPTOP_QUIZ_ID]=['submitLaptopQuiz'];
        (map[lessonId]||[]).forEach(function(id){syncQuizButton(lessonId,id)});
        if(lessonId===LESSON_ID){var b=document.getElementById('submitQuiz');if(b){b.style.display='';b.textContent='Nộp lại bài kiểm tra';}}
      }
      function scrollToDeck(kind){
        if(kind==='c4'){closeLesson();openC4();return;}
        if(kind==='laptop'){var _ov=document.getElementById('genDeckOverlay');if(_ov&&_ov.classList&&_ov.classList.contains&&_ov.classList.contains('open')){var _sc=_ov.querySelector?_ov.querySelector('.lesson'):null;if(_sc&&_sc.scrollTo)_sc.scrollTo({top:0,behavior:'auto'});else if(_sc)_sc.scrollTop=0;return;}var _dc2=document.getElementById('devCareerBody');if(_dc2&&_dc2.scrollIntoView)_dc2.scrollIntoView({behavior:'auto',block:'start'});return;}
        var ovId=kind==='welcome'?'welcomeOverlay':kind==='c2'?'c2Overlay':kind==='c5'?'c5Overlay':'genDeckOverlay';
        var ov=document.getElementById(ovId);if(!ov)return;
        var sc=ov.querySelector('.lesson')||ov;
        if(sc.scrollTo)sc.scrollTo({top:0,behavior:'auto'});else sc.scrollTop=0;
      }
      /* Da ve bai hoc khi sai qua 2 cau (lang le, khong cho biet sai cau nao). */
      function quizAbortCheck(lessonId,qsSel,optSel,total,kind){
        if(userRole==='admin')return false;
        if(bestScoreFor(lessonId)>=passScoreFor(total))return false;
        var ov=kind==='c4'?(document.querySelector('#lessonOverlay')||document):document;
        var wrong=0;
        ov.querySelectorAll(qsSel).forEach(function(q){
          var sel=q.querySelector(optSel+'.selected');
          var pick=null;
          if(sel)pick=Array.prototype.indexOf.call(q.querySelectorAll(optSel),sel);
          else if(q.dataset.selected!==undefined&&q.dataset.selected!=='')pick=Number(q.dataset.selected);
          if(pick!==null&&pick!==Number(q.dataset.answer))wrong++;
        });
        if(wrong>total-passScoreFor(total)){
          setReviewLock(lessonId);
          ov.querySelectorAll(qsSel).forEach(function(q){delete q.dataset.selected;q.querySelectorAll(optSel).forEach(function(o){o.classList.remove('selected','correct','wrong')})});
          showToast('Bạn đã sai 3 câu — hãy học lại bài học rồi làm lại nhé');
          scrollToDeck(kind);
          return true;
        }
        return false;
      }
      /* Mục nhỏ của Chặng 3 Cửa hàng (Kem chốt 16/11): Thu ngân / Tư vấn / Kỹ thuật
         chỉ mỗi vị trí đó thấy riêng bài của mình; Thưởng chung Cửa hàng là chính sách
         chung của cửa hàng nên mọi nhân sự cửa hàng đều thấy. AM và QLCN/Phó QLCN
         thấy cả 3 mục (làm hết mới nắm được nhân sự cửa hàng). slice = [bat dau, ket thuc)
         trong mang C3_SLIDES (36 slide: 5 Cong doan + 10 Thuong chung [2 Phan hoi cam + 8 Thuong 5 tieu chi] + 4 Thu ngan + 8 Tu van + 9 Ky thuat). */
      var CH3_SUBS=[
        {key:'thu-ngan',name:'Thu ngân kiêm kho',desc:'Chính sách lương thưởng Thu ngân kiêm kho',lessonId:'chinh-sach-thu-ngan',slice:[15,19]},
        {key:'tu-van',name:'Nhân viên Tư vấn',desc:'Chính sách lương thưởng + Hoa hồng & Thưởng KPIs phụ kiện',lessonId:'chinh-sach-tu-van',slice:[19,27]},
        {key:'ky-thuat',name:'Kỹ thuật',desc:'Chính sách hoa hồng Kỹ thuật thay thế',lessonId:'chinh-sach-ky-thuat',slice:[27,36]},
        {key:'phan-hoi-cam',name:'Thưởng chung Cửa hàng',desc:'Thưởng Phản hồi cam + Thưởng 5 tiêu chí (thử nghiệm Q4/2026)',lessonId:'thuong-phan-hoi-cam',slice:[5,15]}
      ];
      /* Chuẩn hoá chức vụ để nhận diện QL/Phó QL (và các khối) không bị rớt vì gõ sai dấu: 'chí'→'chi', 'quản lí'→'quan li'... — 20/11: 1 QLCN ghi 'Quản lý chí nhánh' nên không thấy đủ 4 mục Chặng 3. */
      function normPosStr(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/y/g,'i').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();}
      function ch3SubVisible(key){
        if(userRole==='admin')return true;
        var p=normPosStr(myProfile&&myProfile.position?String(myProfile.position):'');
        var isAM=p.indexOf('quan li khu vuc')>-1||/\bam\b/.test(p);
        var isQL=p.indexOf('quan li chi nhanh')>-1||p.indexOf('pho quan li')>-1;
        if(isAM||isQL)return true;
        if(key==='thu-ngan')return p.indexOf('thu ngan')>-1;
        if(key==='tu-van')return p.indexOf('tu van')>-1;
        if(key==='ky-thuat')return p.indexOf('ki thuat')>-1;
        if(key==='phan-hoi-cam')return true;
        return false;
      }
      function visibleCh3Subs(){return CH3_SUBS.filter(function(s){return ch3SubVisible(s.key)})}
      function storeCh3Done(){
        if(c3Viewed)return true; /* đã xem deck 19 slide cũ — giữ nguyên hoàn thành */
        var vis=visibleCh3Subs(); /* Thu ngan/Tu van/Thuong chung: hoan thanh = da nop bai (xem refreshMyStats); Ky thuat: hoan thanh = da xem deck */
        if(!vis.length)return false;
        return vis.every(function(s){return !!ch3Subs[s.lessonId]});
      }
      function prevCommonIdx(i,rm){
        var L=lessonsFor(rm||activeRoadmap());
        for(var j=i-1;j>=0;j--){if(L[j].kind!=='placeholder')return j;}
        return -1;
      }
      function commonLessonDone(i,rm){
        rm=rm||activeRoadmap();
        if(i===0)return module1Done;
        if(i===1)return lessonPassed(SURVEY2_ID,10);
        if(i===2)return rm==='office'?officeC3Viewed:storeCh3Done();
        if(i===3)return rm==='office'?officeC4Viewed:(lessonCompleted&&game4cDone);
        if(i===4)return rm==='office'?false:lessonPassed(SURVEY5_ID,10); /* VP chi co 4 chang tu 18/11 */
        return false;
      }
      function commonLessonOpen(i,rm){
        rm=rm||activeRoadmap();
        if(commonLessonDone(i,rm))return true; /* đã xong thì vẫn mở để xem lại / chơi lại */
        var L=lessonsFor(rm);
        if(L[i].kind==='placeholder')return false;
        var s=lessonSetting(L[i].id);
        if(s&&!s.is_open)return false;
        if(userRole==='admin')return true; /* QTV test: mở được mọi chặng đã mở, không bị kẹt chuỗi */
        var prev=prevCommonIdx(i,rm);
        if(prev>=0&&!commonLessonDone(prev,rm))return false; /* mở tuần tự: xong chặng trước mới mở chặng này */
        return true;
      }
      function currentCommonLessonIdx(rm){
        rm=rm||activeRoadmap();
        var L=lessonsFor(rm);
        for(var i=0;i<L.length;i++){
          if(!commonLessonDone(i,rm)&&commonLessonOpen(i,rm))return i;}
        return -1;
      }
      function commonLessonStatus(i,rm){
        rm=rm||activeRoadmap();
        if(commonLessonDone(i,rm))return 'done';
        if(!commonLessonOpen(i,rm))return 'locked';
        /* "Bắt đầu" chỉ dành cho Chặng 1 (chặng đầu tiên); các chặng đã mở ở dưới hiển thị "Đã mở". */
        return i===0?'current':'open';
      }
      /* Nhan chang da xong: hien diem cao nhat da dat (8/10, 9/10, 10/10);
         chang xem deck khong co diem thi giu chu Da hoan thanh. */
      function ch3BestScore(){
        var vis=visibleCh3Subs(),best=0,any=false;
        vis.forEach(function(s){
          if(s.lessonId==='chinh-sach-ky-thuat')return;
          var id=s.lessonId==='chinh-sach-thu-ngan'?SURVEY3_THU_NGAN_ID:s.lessonId==='chinh-sach-tu-van'?SURVEY3_TU_VAN_ID:SURVEY3_THUONG_CHUNG_ID;
          var b=bestPassScoreFor(id,10);if(b>0){any=true;if(best===0||b<best)best=b;}
        });
        return any?best:0;
      }
      function commonLessonScoreText(i,rm){
        rm=rm||activeRoadmap();
        var sc=0;
        if(rm==='store'){
          if(i===0)sc=bestPassScoreFor(SURVEY_ID,10);
          else if(i===1)sc=bestPassScoreFor(SURVEY2_ID,10);
          else if(i===2)sc=ch3BestScore();
          else if(i===3)sc=bestPassScoreFor(LESSON_ID,10);
          else if(i===4)sc=bestPassScoreFor(SURVEY5_ID,10);
        }else{
          if(i===0)sc=bestPassScoreFor(SURVEY_ID,10);
          else if(i===1)sc=bestPassScoreFor(SURVEY2_ID,10);
        }
        return sc>0?sc+'/10':'Đã hoàn thành';
      }
      function renderCommonLessons(rm){
        rm=rm||activeRoadmap();
        var list=document.getElementById(rm==='office'?'officeLessonList':'commonLessonList');
        if(!list)return;
        list.className='common-roadmap';
        var cur=currentCommonLessonIdx(rm);
        var L=lessonsFor(rm);
        var n=L.length;
        var lastDone=-1;
        var items=L.map(function(Li,i){
          var st=commonLessonStatus(i,rm);
          if(st==='done')lastDone=i;
          var nodeInner=st==='done'?'\u2713':st==='locked'?'\uD83D\uDD12':(i+1<10?'0'+(i+1):String(i+1));
          var nodeCls=st==='done'?'done':st==='locked'?'locked':(i===cur?'current':'');
          var action;
          if(st==='done')action='<span class="act">'+commonLessonScoreText(i,rm)+'</span>';
          else if(commonLessonExpired(i))action=userRole==='admin'?'<span class="act">\u0110\u00e3 h\u1ebft h\u1ea1n \u2014 b\u1ea5m \u0111\u1ec3 xem th\u1eed (QTV)</span>':'<span>\u0110\u00e3 h\u1ebft h\u1ea1n \u2014 b\u00e0i \u0111\u00e3 kh\u00f3a</span>';
          else if(st==='locked')action='<span>Ch\u01b0a m\u1edf \u2014 n\u1ed9i dung \u0111ang \u0111\u01b0\u1ee3c chu\u1ea9n b\u1ecb</span>';
          else if(rm==='store'&&i===3&&lessonCompleted&&!game4cDone)action='<span class="act">Chơi game 4C →</span>';
          else if(rm==='store'&&i===3)action='<span class="act">Học lý thuyết →</span>';
          else if(rm==='store'&&i===2)action='<span class="act">Chọn mục →</span>';
          else action='<span class="act">Bắt đầu →</span>';
          return{L:Li,i:i,st:st,nodeInner:nodeInner,nodeCls:nodeCls,action:action};
        });
        var fillPct=lastDone>0?Math.round(lastDone/(n-1)*100):0;
        var stepper='<div class="common-stepper"><div class="cs-track"><div class="cs-fill" style="width:'+fillPct+'%"></div></div><div class="cs-nodes">'+items.map(function(it){
          return '<button class="cs-node '+it.nodeCls+'" type="button" data-chang="'+it.i+'" aria-label="Ch\u1eb7ng '+(it.i+1)+': '+escapeHtml(it.L.name)+'"><span class="cs-node-icon">'+it.nodeInner+'</span><span class="cs-node-label">Ch\u1eb7ng '+(it.i+1)+'</span></button>';
        }).join('')+'</div></div>';
        var rows=items.map(function(it){
          return '<button class="common-row'+(it.st==='done'?' is-done':'')+(it.st==='locked'?' is-locked':'')+'" type="button" data-chang="'+it.i+'" aria-label="Ch\u1eb7ng '+(it.i+1)+': '+escapeHtml(it.L.name)+'"><span class="common-row-icon '+it.nodeCls+'">'+it.nodeInner+'</span><span class="common-row-main"><span class="common-row-type">Ch\u1eb7ng '+(it.i+1)+'</span><span class="common-row-title">'+escapeHtml(it.L.name)+'</span><span class="common-row-desc">'+escapeHtml(it.L.desc)+'</span></span><span class="common-row-act">'+it.action+'</span></button>';
        }).join('');
        list.innerHTML=stepper+'<div class="common-list">'+rows+'</div>';
        list.querySelectorAll('[data-chang]').forEach(function(el){
          el.addEventListener('click',function(){openCommonLesson(Number(el.getAttribute('data-chang')),el,rm)});
        });
        var rc=document.getElementById(rm==='office'?'routeContinueOffice':'routeContinue');
        if(rc){
          if(cur>=0){rc.textContent='Bắt đầu Chặng '+(cur+1);rc.disabled=false;}
          else if(commonDone(rm)){rc.textContent='Đã hoàn thành Lộ trình chung';rc.disabled=true;}
          else{rc.textContent='Không còn chặng nào đang mở';rc.disabled=true;}
        }
      }
      function openCommonLesson(i,btn,rm){
        rm=rm||activeRoadmap();
        var L=lessonsFor(rm);
        if(i<0||i>=L.length)return;
        var isAdmin=userRole==='admin'; /* QTV test: admin không bị khóa hết hạn, không bị kẹt chặng 4 (Kem chốt 09/11) */
        if(!isAdmin&&commonLessonExpired(i)){showToast('Chặng này đã hết hạn — bài đã khóa');return;}
        if(rm==='store'&&!isAdmin&&i===3&&!commonLessonDone(0,'store')){var _s3=lessonSetting(L[3].id);if(!_s3||_s3.is_open){showToast('Hoàn thành Chặng 1 trước để mở chặng này');return;}}
        if(!commonLessonOpen(i,rm)){showToast('Chặng này chưa mở — nội dung đang được chuẩn bị');return;}
        var Li=L[i];
        if(Li.kind==='placeholder'){showToast('Nội dung chặng này đang được chuẩn bị');return;}
        if(Li.kind==='deck'){openWelcome();return;}
        if(Li.kind==='lesson4c'){
          /* Chặng 4C mở deck 10 slide Văn hoá 4C trước (Nội bộ 5 rồi Khách hàng 5);
             bấm nút trong overlay mới sang quiz/game (Kem chốt 11/11). */
          openC4();
          return;
        }
        if(Li.kind==='phucloi'){openCh3Picker();return;}
        if(Li.kind==='lesson4c-office'){
          openGenDeck({title:'Chặng 3 · Văn hoá 4C (Nội bộ)',slides:C4_SLIDES.slice(0,5),alts:['Văn hoá 4C nội bộ — Tổng quan','Văn hoá 4C nội bộ — Chủ động','Văn hoá 4C nội bộ — Cười','Văn hoá 4C nội bộ — Chào','Văn hoá 4C nội bộ — Cảm ơn'],note:'Xem hết 5 slide Văn hoá 4C nội bộ nhé.',lessonId:'van-hoa-4c-noi-bo'});
          return;
        }
        if(Li.kind==='khong-office'){
          openGenDeck({title:'Chặng 4 · 12 Không',slides:C5_SLIDES.slice(0,13),alts:C5_ALTS_12,note:'Xem hết 13 slide để nắm rõ 12 điều không được làm trong nội bộ nhé.',lessonId:'muoi-hai-khong'});
          return;
        }
        if(Li.kind==='khong'){
          /* Chặng 2 (đồng phục) và Chặng 5 (4 Không/12 Không) đều là chặng đọc — mở deck riêng theo id (Kem chốt 12/11). */
          if(Li.id==='quy-dinh-noi-quy'){if(rm==='office')openC2Office();else openC2();return;}
          openC5();
          return;
        }
        openLesson(btn||null);
      }
      document.getElementById('routeContinue').addEventListener('click',function(){
        var cur=currentCommonLessonIdx('store');
        if(cur>=0)openCommonLesson(cur,null,'store');
      });
      var _rco=document.getElementById('routeContinueOffice');
      if(_rco)_rco.addEventListener('click',function(){
        var cur=currentCommonLessonIdx('office');
        if(cur>=0)openCommonLesson(cur,null,'office');
      });
      function completeCurrentLesson(){
        if(lessonCompleted)return;
        lessonCompleted=true;
        saveLessonProgress().then(function(){refreshMyStats()});
        /* Thẻ 'Bài học dành cho bạn' đã gỡ khỏi Trang chủ (03/11) — các thao tác dưới
           chỉ chạy khi phần tử còn tồn tại, để không lỗi khi hoàn thành bài. */
        var currentCourse=document.getElementById('currentCourse');
        if(currentCourse){
          currentCourse.classList.add('completed');
          var _cp=document.getElementById('currentProgress');if(_cp)_cp.style.width='100%';
          var currentAction=document.getElementById('currentCourseAction');
          if(currentAction){
            currentAction.disabled=true;
            currentAction.setAttribute('aria-label','Bài học đã hoàn thành');
            currentAction.innerHTML='<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>';
          }
          var nextAction=document.getElementById('nextCourseAction');
          if(nextAction){
            var unlockedAction=nextAction.cloneNode(true);
            unlockedAction.removeAttribute('data-toast');
            unlockedAction.setAttribute('aria-label','Mở bài học tiếp theo');
            unlockedAction.innerHTML='<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>';
            nextAction.parentNode.replaceChild(unlockedAction,nextAction);
            unlockedAction.addEventListener('click',function(){openLesson(unlockedAction,true)});
          }
        }
        renderCommonLessons();
        document.getElementById('heroTitle').innerHTML='Chuẩn tác phong<br>tạo nên sự chuyên nghiệp.';
      }
      document.getElementById('submitQuiz').addEventListener('click',async function(){
        if(lessonPassed(LESSON_ID,10)){document.getElementById('submitQuiz').style.display='none';document.getElementById('completionActions').classList.add('show');return;}
        if(isQuizLocked(LESSON_ID)){closeLesson();openC4();showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var questions=document.querySelectorAll('.question');var answered=0,score=0;
        questions.forEach(function(q){
          var selected=q.dataset.selected;if(selected!==undefined){answered++}
          q.querySelectorAll('.option').forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===Number(selected)&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(Number(selected)===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('quizResult');
        var successCard=document.getElementById('successCard');
        successCard.classList.remove('show');
        if(answered<questions.length){result.textContent='Hãy trả lời đủ '+questions.length+' câu.';return}
        var _sbtn=document.getElementById('submitQuiz');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+questions.length+' câu đúng';
        var _dq=await recordQuizAttempt(score,questions.length,{set:'q4',picks:quizPicksFrom(questions)});
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(questions.length))completeCurrentLesson();
        if(score>=passScoreFor(questions.length)){
          successCard.classList.add('show');
          document.getElementById('submitQuiz').style.display='none';
          document.getElementById('completionActions').classList.add('show');
          successCard.scrollIntoView({behavior:'smooth',block:'nearest'});
          showToast('Xuất sắc! Đã cộng '+_dq+' XP và mở bài tiếp theo');
        }else{
          setReviewLock(LESSON_ID);
          document.getElementById('submitQuiz').textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học 4C rồi làm lại nhé');
        }
      });
      function markModule1Done(){
        if(module1Done)return;module1Done=true;
        renderCommonLessons();
      }
      function surveyProgress(){var qs=document.querySelectorAll('.sq-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq-option.selected'))n++});var p=document.getElementById('surveyProgress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq-question').forEach(function(q){q.querySelectorAll('.sq-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('surveyResult');if(_r)_r.textContent='';surveyProgress();quizAbortCheck(SURVEY_ID,'.sq-question','.sq-option',10,'welcome')})})});
      document.getElementById('submitSurvey').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey');if(_db&&_db.dataset.done==='1'){closeWelcome();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY_ID)){scrollToDeck('welcome');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq-option');
          var sel=q.querySelector('.sq-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('surveyResult');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';surveyProgress();return}
        var _sbtn=document.getElementById('submitSurvey');if(_sbtn)_sbtn.disabled=true;
        var score10=score; /* 10 câu -> thang điểm 10: mỗi câu đúng = 1 điểm */
        var _d1=xpDeltaFor(SURVEY_ID,score);
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var suc=document.getElementById('surveySuccess');
        if(suc){
          var st=document.getElementById('surveySuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('surveySuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score10+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d1+' XP — Bài 1 đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY_ID,score:score,total:qs.length,xp_earned:_d1,answers:{set:'sq',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        var sBtn=document.getElementById('submitSurvey');
        if(score>=passScoreFor(qs.length))markModule1Done();await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d1+' XP và hoàn thành Bài 1');
        }else{
          setReviewLock(SURVEY_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      /* ---- Bài kiểm tra Chặng 2: 10 câu Quy định - Nội quy (Kem chốt 13/11) ---- */
      function survey2Progress(){var qs=document.querySelectorAll('.sq2-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq2-option.selected'))n++});var p=document.getElementById('survey2Progress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq2-question').forEach(function(q){q.querySelectorAll('.sq2-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY2_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq2-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('survey2Result');if(_r)_r.textContent='';survey2Progress();quizAbortCheck(SURVEY2_ID,'.sq2-question','.sq2-option',10,'c2')})})});
      document.getElementById('submitSurvey2').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey2');if(_db&&_db.dataset.done==='1'){closeC2();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY2_ID)){scrollToDeck('c2');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq2-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq2-option');
          var sel=q.querySelector('.sq2-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('survey2Result');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';survey2Progress();return}
        var _sbtn=document.getElementById('submitSurvey2');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d2=xpDeltaFor(SURVEY2_ID,score);
        var suc=document.getElementById('survey2Success');
        if(suc){
          var st=document.getElementById('survey2SuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('survey2SuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d2+' XP — Chặng 2 đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY2_ID,score:score,total:qs.length,xp_earned:_d2,answers:{set:'sq2',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        var sBtn=document.getElementById('submitSurvey2');
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d2+' XP và hoàn thành Chặng 2');
        }else{
          setReviewLock(SURVEY2_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      /* ---- Quiz Chặng 2 Khối Văn phòng (mirror quiz Cửa hàng, class sq2o-*; cùng SURVEY2_ID) ---- */
      function survey2OfficeProgress(){var qs=document.querySelectorAll('.sq2o-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq2o-option.selected'))n++});var p=document.getElementById('survey2OfficeProgress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq2o-question').forEach(function(q){q.querySelectorAll('.sq2o-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY2_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq2o-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('survey2OfficeResult');if(_r)_r.textContent='';survey2OfficeProgress();quizAbortCheck(SURVEY2_ID,'.sq2o-question','.sq2o-option',10,'c2')})})});
      document.getElementById('submitSurvey2Office').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey2Office');if(_db&&_db.dataset.done==='1'){closeC2();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY2_ID)){scrollToDeck('c2');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq2o-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq2o-option');
          var sel=q.querySelector('.sq2o-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('survey2OfficeResult');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';survey2OfficeProgress();return}
        var _sbtn=document.getElementById('submitSurvey2Office');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d2=xpDeltaFor(SURVEY2_ID,score);
        var suc=document.getElementById('survey2OfficeSuccess');
        if(suc){
          var st=document.getElementById('survey2OfficeSuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('survey2OfficeSuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d2+' XP — Chặng 2 đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY2_ID,score:score,total:qs.length,xp_earned:_d2,answers:{set:'sq2o',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        var sBtn=document.getElementById('submitSurvey2Office');
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d2+' XP và hoàn thành Chặng 2');
        }else{
          setReviewLock(SURVEY2_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      /* ---- Bài tập Thu ngân kiêm kho (Chặng 3 Cửa hàng, Kem chốt 16/11): 10 câu chính sách lương ---- */
      function survey3ThuNganProgress(){var qs=document.querySelectorAll('.sq3tn-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq3tn-option.selected'))n++});var p=document.getElementById('survey3ThuNganProgress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq3tn-question').forEach(function(q){q.querySelectorAll('.sq3tn-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY3_THU_NGAN_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq3tn-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('survey3ThuNganResult');if(_r)_r.textContent='';survey3ThuNganProgress();quizAbortCheck(SURVEY3_THU_NGAN_ID,'.sq3tn-question','.sq3tn-option',10,'gen')})})});
      document.getElementById('submitSurvey3ThuNgan').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey3ThuNgan');if(_db&&_db.dataset.done==='1'){closeGenDeck();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY3_THU_NGAN_ID)){scrollToDeck('gen');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq3tn-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq3tn-option');
          var sel=q.querySelector('.sq3tn-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('survey3ThuNganResult');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';survey3ThuNganProgress();return}
        var _sbtn=document.getElementById('submitSurvey3ThuNgan');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d3=xpDeltaFor(SURVEY3_THU_NGAN_ID,score);
        var suc=document.getElementById('survey3ThuNganSuccess');
        if(suc){
          var st=document.getElementById('survey3ThuNganSuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('survey3ThuNganSuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d3+' XP — mục Thu ngân kiêm kho đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY3_THU_NGAN_ID,score:score,total:qs.length,xp_earned:_d3,answers:{set:'sq3tn',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        /* Nộp bài = xong mục Thu ngân (giống Chang 2/5: nộp bài là xong); ghi nhan vao lesson_progress + ch3Subs. */
        if(score>=passScoreFor(qs.length)&&currentUser){try{var ok2=await markViewed('chinh-sach-thu-ngan');if(ok2){ch3Subs['chinh-sach-thu-ngan']=true;if(storeCh3Done()){await markViewed('phuc-loi');c3Viewed=true;}}}catch(e){}}
        var sBtn=document.getElementById('submitSurvey3ThuNgan');
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d3+' XP và hoàn thành mục Thu ngân kiêm kho');
        }else{
          setReviewLock(SURVEY3_THU_NGAN_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      /* ---- Bài tập Nhân viên Tư vấn (Chặng 3 Cửa hàng, Kem chốt 16/11): 10 câu lương & hoa hồng/KPIs ---- */
      function survey3TuVanProgress(){var qs=document.querySelectorAll('.sq3tv-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq3tv-option.selected'))n++});var p=document.getElementById('survey3TuVanProgress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq3tv-question').forEach(function(q){q.querySelectorAll('.sq3tv-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY3_TU_VAN_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq3tv-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('survey3TuVanResult');if(_r)_r.textContent='';survey3TuVanProgress();quizAbortCheck(SURVEY3_TU_VAN_ID,'.sq3tv-question','.sq3tv-option',10,'gen')})})});
      document.getElementById('submitSurvey3TuVan').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey3TuVan');if(_db&&_db.dataset.done==='1'){closeGenDeck();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY3_TU_VAN_ID)){scrollToDeck('gen');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq3tv-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq3tv-option');
          var sel=q.querySelector('.sq3tv-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('survey3TuVanResult');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';survey3TuVanProgress();return}
        var _sbtn=document.getElementById('submitSurvey3TuVan');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d3v=xpDeltaFor(SURVEY3_TU_VAN_ID,score);
        var suc=document.getElementById('survey3TuVanSuccess');
        if(suc){
          var st=document.getElementById('survey3TuVanSuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('survey3TuVanSuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d3v+' XP — mục Nhân viên Tư vấn đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY3_TU_VAN_ID,score:score,total:qs.length,xp_earned:_d3v,answers:{set:'sq3tv',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        /* Nộp bài = xong mục Tư vấn (giống Thu ngân); ghi nhan vao lesson_progress + ch3Subs. */
        if(score>=passScoreFor(qs.length)&&currentUser){try{var ok2=await markViewed('chinh-sach-tu-van');if(ok2){ch3Subs['chinh-sach-tu-van']=true;if(storeCh3Done()){await markViewed('phuc-loi');c3Viewed=true;}}}catch(e){}}
        var sBtn=document.getElementById('submitSurvey3TuVan');
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d3v+' XP và hoàn thành mục Nhân viên Tư vấn');
        }else{
          setReviewLock(SURVEY3_TU_VAN_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      /* ---- Bài tập Thưởng chung Cửa hàng (Chặng 3 Cửa hàng, Kem chốt 17/11): 10 câu Thưởng 5 tiêu chí ---- */
      function survey3ThuongChungProgress(){var qs=document.querySelectorAll('.sq3tc-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq3tc-option.selected'))n++});var p=document.getElementById('survey3ThuongChungProgress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq3tc-question').forEach(function(q){q.querySelectorAll('.sq3tc-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY3_THUONG_CHUNG_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq3tc-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('survey3ThuongChungResult');if(_r)_r.textContent='';survey3ThuongChungProgress();quizAbortCheck(SURVEY3_THUONG_CHUNG_ID,'.sq3tc-question','.sq3tc-option',10,'gen')})})});
      document.getElementById('submitSurvey3ThuongChung').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey3ThuongChung');if(_db&&_db.dataset.done==='1'){closeGenDeck();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY3_THUONG_CHUNG_ID)){scrollToDeck('gen');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq3tc-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq3tc-option');
          var sel=q.querySelector('.sq3tc-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('survey3ThuongChungResult');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';survey3ThuongChungProgress();return}
        var _sbtn=document.getElementById('submitSurvey3ThuongChung');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d3c=xpDeltaFor(SURVEY3_THUONG_CHUNG_ID,score);
        var suc=document.getElementById('survey3ThuongChungSuccess');
        if(suc){
          var st=document.getElementById('survey3ThuongChungSuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('survey3ThuongChungSuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d3c+' XP — mục Thưởng chung Cửa hàng đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY3_THUONG_CHUNG_ID,score:score,total:qs.length,xp_earned:_d3c,answers:{set:'sq3tc',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        /* Nộp bài = xong mục Tư vấn (giống Thu ngân); ghi nhan vao lesson_progress + ch3Subs. */
        if(score>=passScoreFor(qs.length)&&currentUser){try{var ok2=await markViewed('thuong-phan-hoi-cam');if(ok2){ch3Subs['thuong-phan-hoi-cam']=true;if(storeCh3Done()){await markViewed('phuc-loi');c3Viewed=true;}}}catch(e){}}
        var sBtn=document.getElementById('submitSurvey3ThuongChung');
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d3c+' XP và hoàn thành mục Thưởng chung Cửa hàng');
        }else{
          setReviewLock(SURVEY3_THUONG_CHUNG_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      /* ---- Bài kiểm tra Chặng 5: 10 câu Quy định 4 Không và 12 Không (Kem chốt 13/11) ---- */
      function survey5Progress(){var qs=document.querySelectorAll('.sq5-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq5-option.selected'))n++});var p=document.getElementById('survey5Progress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      document.querySelectorAll('.sq5-question').forEach(function(q){q.querySelectorAll('.sq5-option').forEach(function(opt,idx){opt.addEventListener('click',function(){if(isQuizLocked(SURVEY5_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}q.querySelectorAll('.sq5-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});opt.classList.add('selected');q.dataset.selected=idx;var _r=document.getElementById('survey5Result');if(_r)_r.textContent='';survey5Progress();quizAbortCheck(SURVEY5_ID,'.sq5-question','.sq5-option',10,'c5')})})});
      document.getElementById('submitSurvey5').addEventListener('click',async function(){
        var _db=document.getElementById('submitSurvey5');if(_db&&_db.dataset.done==='1'){closeC5();switchView('route');showDevScreen(primaryDevScreen());return;}
        if(isQuizLocked(SURVEY5_ID)){scrollToDeck('c5');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq5-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq5-option');
          var sel=q.querySelector('.sq5-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('survey5Result');
        if(answered<qs.length){result.textContent='Hãy trả lời đủ '+qs.length+' câu.';survey5Progress();return}
        var _sbtn=document.getElementById('submitSurvey5');if(_sbtn)_sbtn.disabled=true;
        result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d5=xpDeltaFor(SURVEY5_ID,score);
        var suc=document.getElementById('survey5Success');
        if(suc){
          var st=document.getElementById('survey5SuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('survey5SuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d5+' XP — Chặng 5 đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
          suc.scrollIntoView({behavior:'smooth',block:'nearest'});
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:SURVEY5_ID,score:score,total:qs.length,xp_earned:_d5,answers:{set:'sq5',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        var sBtn=document.getElementById('submitSurvey5');
        await refreshMyStats();if(_sbtn)_sbtn.disabled=false;
        if(score>=passScoreFor(qs.length)){
          sBtn.textContent=score+'/10';sBtn.dataset.done='1';
          showToast('Xuất sắc! Đã cộng '+_d5+' XP và hoàn thành Chặng 5');
        }else{
          setReviewLock(SURVEY5_ID);
          sBtn.textContent='Xem lại bài học →';
          showToast('Chưa đạt 8/10 — hãy xem lại hết bài học rồi làm lại nhé');
        }
      });
      document.getElementById('nextLesson').addEventListener('click',function(){closeLesson();var cur=currentCommonLessonIdx();if(cur>=0)openCommonLesson(cur);else{switchView('route');showDevScreen('common')}});
      document.getElementById('backToRoute').addEventListener('click',function(){closeLesson();switchView('route');showDevScreen(primaryDevScreen())});
      document.getElementById('startNextVideo').addEventListener('click',function(){closeLesson();switchView('route');showDevScreen(primaryDevScreen())});

      document.querySelectorAll('.segmented').forEach(function(group){group.querySelectorAll('button').forEach(function(btn){btn.addEventListener('click',function(){
        group.querySelectorAll('button').forEach(function(b){b.classList.remove('active');if(group.getAttribute('data-group')==='scope')b.setAttribute('aria-pressed','false')});
        btn.classList.add('active');
        if(group.getAttribute('data-group')==='scope'){
          btn.setAttribute('aria-pressed','true');
          renderRanking(btn.getAttribute('data-scope'));
        }
        showToast('Đã chuyển sang '+btn.textContent.toLowerCase());
      })})});
      var toast=document.getElementById('toast');var toastTimer;
      function showToast(text){toast.textContent=text;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(function(){toast.classList.remove('show')},2300)}
      document.querySelectorAll('[data-toast]').forEach(function(btn){btn.addEventListener('click',function(){showToast(btn.getAttribute('data-toast'))})});

      var reminder=document.getElementById('reminderPanel');
      document.getElementById('notifyBtn').addEventListener('click',function(e){e.stopPropagation();renderReminders();reminder.classList.toggle('open')});
      document.getElementById('reminderClose').addEventListener('click',function(){reminder.classList.remove('open')});
      document.addEventListener('click',function(e){if(reminder.classList.contains('open')&&!reminder.contains(e.target)&&!document.getElementById('notifyBtn').contains(e.target)){reminder.classList.remove('open')}});

      var activity=document.getElementById('activityModal');
      var activityTitle=document.getElementById('activityTitle');
      var activityBody=document.getElementById('activityBody');
      function closeActivity(){activity.classList.remove('open');document.body.style.overflow='';var ac=activity.querySelector('.activity-card');if(ac)ac.classList.remove('wide')}
      document.getElementById('activityClose').addEventListener('click',closeActivity);
      activity.addEventListener('click',function(e){if(e.target===activity)closeActivity()});
      document.querySelectorAll('[data-activity]').forEach(function(btn){btn.addEventListener('click',function(){
        var type=btn.getAttribute('data-activity');
        if(type==='quiz'||type==='video'){
          lastFocus=btn;overlay.classList.add('open');document.body.style.overflow='hidden';
          document.getElementById('closeLesson').focus();
          if(type==='video')showToast('Clip bài học đã sẵn sàng');
          return;
        }
        activity.classList.add('open');document.body.style.overflow='hidden';
        if(type==='essay'){
          activityTitle.textContent='Tự luận tình huống';
          activityBody.innerHTML='<p>Khách hàng lo lắng vì thời gian sửa kéo dài hơn dự kiến. Bạn sẽ phản hồi thế nào để khách hàng an tâm?</p><textarea aria-label="Câu trả lời tự luận" placeholder="Viết câu trả lời của bạn..."></textarea><button class="primary" id="activityDone">Hoàn thành</button>';
        }else if(type==='survey'){
          activityTitle.textContent='Khảo sát sau bài học';
          activityBody.innerHTML='<p>Nội dung vừa học giúp bạn tự tin đến mức nào khi xử lý tình huống với khách hàng?</p><div class="survey-options"><button>Rất tự tin</button><button>Khá tự tin</button><button>Cần luyện thêm</button></div><button class="primary" id="activityDone">Gửi phản hồi</button>';
          activityBody.querySelectorAll('.survey-options button').forEach(function(o){o.addEventListener('click',function(){activityBody.querySelectorAll('.survey-options button').forEach(function(x){x.classList.remove('selected')});o.classList.add('selected')})});
        }else{
          activityTitle.textContent='Mini-game · Thử thách vui';
          function showGameMenu(){
            var card0=document.querySelector('.activity-card');if(card0)card0.classList.remove('wide');
            activityTitle.textContent='Mini-game · Thử thách vui';
            /* Kem 09/11: chỉ giữ Vượt ải 4C trong Mini-game — 4 game kia (Lật thẻ, Khách khó tính, Đố nhanh, Xếp trình tự) tạm ẩn khỏi menu, code vẫn còn để khôi phục khi cần. Kem 11/11: thêm game thứ 2 'Chạy cùng Fastie' (kiểu Khủng long, 4C Nội bộ) — hoàn thành hết 2 game được +20 XP. */
            var _stBest=bestPassScoreFor('mini-game-vuot-ai-4c',10),_stLock=isQuizLocked('mini-game-vuot-ai-4c');
            var _dnBest=bestPassScoreFor('mini-game-chay-cung-fastie',10),_dnLock=isQuizLocked('mini-game-chay-cung-fastie');
            activityBody.innerHTML='<p>Chọn một thử thách để chơi và cộng XP — hoàn thành hết 2 game được +20 XP:</p><div class="game-menu"><button class="game-pick" id="pickStage" type="button"'+(_stBest>0||_stLock?' disabled':'')+'><span class="game-pick-icon">🏪</span><span><strong>Vượt ải 4C</strong><small>'+(_stBest>0?('Đã đạt '+_stBest+'/10'):(_stLock?'Xem lại bài học 4C để chơi lại':'Mô phỏng cửa hàng · 3 ải · tối đa 10 XP'))+'</small></span></button><button class="game-pick" id="pickDino" type="button"'+(_dnBest>0||_dnLock?' disabled':'')+'><span class="game-pick-icon">🌵</span><span><strong>Chạy cùng Fastie</strong><small>'+(_dnBest>0?('Đã đạt '+_dnBest+'/10'):(_dnLock?'Xem lại bài học 4C để chơi lại':'Chạy bộ kiểu Khủng long · 4C Nội bộ · 3 tim · tối đa 10 XP'))+'</small></span></button></div>';
            var _ps=document.getElementById('pickStage');if(_ps&&!_ps.disabled)_ps.addEventListener('click',startStageGame);
            var _pd=document.getElementById('pickDino');if(_pd&&!_pd.disabled)_pd.addEventListener('click',startDinoGame);
          }
          /* Kem 11/11: hiệu ứng ăn mừng chung cho mọi game — pháo giấy tung lên khi hoàn thành. */
          function confettiBurst(){
            var layer=document.createElement('div');
            layer.className='confetti-layer';
            var colors=['#e84924','#e5ad32','#176b61','#dce94d','#f472b6','#7c5cbf','#ffb703'];
            for(var i=0;i<44;i++){
              var p=document.createElement('span');
              p.className='confetti-piece';
              p.style.left=(Math.random()*100)+'%';
              p.style.background=colors[i%colors.length];
              p.style.animationDuration=(2.4+Math.random()*1.4)+'s';
              p.style.animationDelay=(Math.random()*0.5)+'s';
              if(i%3===0)p.style.borderRadius='50%';
              layer.appendChild(p);
            }
            document.body.appendChild(layer);
            setTimeout(function(){if(layer.parentNode)layer.parentNode.removeChild(layer);},4800);
          }
          function startMemGame(){
          activityTitle.textContent='Mini-game · Lật thẻ 4C';
          var PAIRS=[
            {icon:'⚡',label:'Chủ động',color:'#e84924',soft:'#ffe7df',situation:'Chị khách đứng nhìn quanh, chưa mở lời, đang tìm người giúp',why:'Đừng đợi khách mở lời — chủ động hỏi thăm thể hiện sự quan tâm chân thành.'},
            {icon:'😊',label:'Cười',color:'#0f766e',soft:'#dceee9',situation:'Khách tỏ vẻ khó chịu vì chờ đợi quá lâu',why:'Giải thích dài dòng nghe như biện minh — nụ cười thân thiện + cập nhật tiến độ cụ thể mới xoa dịu được.'},
            {icon:'👋',label:'Chào',color:'#b97f10',soft:'#faecc9',situation:'Khách đã nhận máy xong, chuẩn bị ra về',why:'Đừng để khách ra về trong im lặng — lời chào tạm biệt ấm áp là dấu chấm đẹp cho trải nghiệm.'},
            {icon:'🙏',label:'Cảm ơn',color:'#7c5cbf',soft:'#ece5f9',situation:'Khách tham khảo xong, quyết định chưa sửa, ra về',why:'Thái độ trân trọng ngay cả khi khách chưa mua — đó là cách gieo niềm tin cho lần quay lại sau.'}
          ];
          var RECALL=[
            {def:'Ghi nhận và tiếp đón khách đúng lúc',a:0},
            {def:'Tạo thiện cảm khi khách phải chờ',a:1},
            {def:'Chào khách đúng thời điểm',a:2},
            {def:'Khép lại trải nghiệm bằng sự trân trọng',a:3}
          ];
          activityBody.innerHTML='<button class="linklike" id="backMenu" type="button">‹ Chọn game khác</button><p class="mem-intro">Tìm 2 thẻ cùng cặp: chữ <b>C</b> đi với đúng <b>tình huống</b> của nó. Ghép đúng sẽ thấy dòng “vì sao” — lật xong còn có vòng nhớ lại!</p><div class="mem-stats"><span class="mem-stat">🔄 Lượt lật: <b id="memTurns">0</b></span><span class="mem-stat">🎯 Cặp đã tìm: <b><span id="memFound">0</span>/4</b></span></div><div class="mem-why" id="memWhy" hidden></div><div class="mem-grid" id="memGrid" role="grid" aria-label="Bàn thẻ 4C"></div><div id="memRecall" hidden><h3 class="mem-recall-title" id="memRecallTitle"></h3><p class="mem-recall-q" id="memRecallQ"></p><div class="mem-recall-opts" id="memRecallOpts"></div><p class="mem-recall-fb" id="memRecallFb" hidden></p><button class="primary" id="memRecallNext" type="button" hidden></button></div><div class="success-card" id="memWin" role="status"><img src="assets/fastie-celebrate.webp" alt="Sóc Fastie ăn mừng chiến thắng"><div><h3>Tuyệt vời!</h3><p id="memWinText"></p><button class="primary" id="memReplay" type="button">Chơi lại</button></div></div>';
          var memGrid=document.getElementById('memGrid'),memFirst=null,memLock=false,memTurns=0,memFound=0,memDone=false,memRecallIdx=0,memRecallScore=0,memFlipXp=0;
          function memBuild(){
            var deck=[];
            PAIRS.forEach(function(p,i){deck.push({pair:i,kind:'letter'});deck.push({pair:i,kind:'sit'});});
            for(var k=deck.length-1;k>0;k--){var j=Math.floor(Math.random()*(k+1));var t=deck[k];deck[k]=deck[j];deck[j]=t;}
            memGrid.innerHTML='';
            deck.forEach(function(c){
              var p=PAIRS[c.pair];
              var el=document.createElement('button');
              el.type='button';el.className='mem-card';el.setAttribute('aria-label','Thẻ úp, bấm để lật');
              el.innerHTML='<span class="mem-inner"><span class="mem-face mem-front">?</span><span class="mem-face mem-back" style="--pc:'+p.color+';--ps:'+p.soft+'"><span class="mem-icon">'+p.icon+'</span>'+(c.kind==='letter'?'<span class="mem-letter">C</span>':'<span class="mem-sit">'+p.situation+'</span>')+'</span></span>';
              el._pair=c.pair;
              el.addEventListener('click',function(){memFlip(el);});
              memGrid.appendChild(el);
            });
            memFirst=null;memLock=false;memTurns=0;memFound=0;memDone=false;memRecallIdx=0;memRecallScore=0;memFlipXp=0;
            document.getElementById('memTurns').textContent='0';
            document.getElementById('memFound').textContent='0';
            document.getElementById('memWhy').hidden=true;
            document.getElementById('memRecall').hidden=true;
            document.getElementById('memGrid').style.display='';
            document.getElementById('memWin').classList.remove('show');
          }
          function memShowWhy(pairIdx){
            var p=PAIRS[pairIdx];
            var w=document.getElementById('memWhy');
            w.innerHTML='<b>💡 '+p.label+':</b> '+p.why;
            w.hidden=false;
          }
          function memFlip(el){
            if(memLock||memDone||el.classList.contains('flipped'))return;
            el.classList.add('flipped');
            el.setAttribute('aria-label','Thẻ đã lật');
            if(!memFirst){memFirst=el;return;}
            memTurns++;document.getElementById('memTurns').textContent=memTurns;
            if(memFirst._pair===el._pair){
              memFirst.classList.add('matched');el.classList.add('matched');
              memFirst=null;memFound++;document.getElementById('memFound').textContent=memFound;
              memShowWhy(el._pair);
              if(memFound===PAIRS.length)startRecall();
            }else{
              memLock=true;
              var a=memFirst,b=el;memFirst=null;
              setTimeout(function(){a.classList.remove('flipped');a.setAttribute('aria-label','Thẻ úp, bấm để lật');b.classList.remove('flipped');b.setAttribute('aria-label','Thẻ úp, bấm để lật');memLock=false;},850);
            }
          }
          function startRecall(){
            memFlipXp=Math.max(2,6-(memTurns-PAIRS.length)); /* lật thẻ tối đa 6 XP */
            memRecallIdx=0;memRecallScore=0;
            document.getElementById('memGrid').style.display='none';
            document.getElementById('memWhy').hidden=true;
            document.getElementById('memRecall').hidden=false;
            renderRecallQ();
          }
          function renderRecallQ(){
            var q=RECALL[memRecallIdx];
            document.getElementById('memRecallTitle').textContent='Vòng nhớ lại · Câu '+(memRecallIdx+1)+'/'+RECALL.length;
            document.getElementById('memRecallQ').textContent='Chữ C nào có nghĩa là “'+q.def+'”?';
            document.getElementById('memRecallFb').hidden=true;
            var next=document.getElementById('memRecallNext');
            next.hidden=true;
            var opts=document.getElementById('memRecallOpts');
            opts.innerHTML='';
            var order=[0,1,2,3];
            for(var k=order.length-1;k>0;k--){var j=Math.floor(Math.random()*(k+1));var t=order[k];order[k]=order[j];order[j]=t;}
            order.forEach(function(pi){
              var p=PAIRS[pi];
              var b=document.createElement('button');
              b.type='button';b.className='mem-recall-opt';b.style.setProperty('--pc',p.color);b.style.setProperty('--ps',p.soft);
              b.innerHTML='<span class="mem-icon">'+p.icon+'</span><span>'+p.label+'</span>';
              b._pair=pi;
              b.addEventListener('click',function(){memAnswerRecall(b,pi);});
              opts.appendChild(b);
            });
          }
          function memAnswerRecall(btn,pi){
            var q=RECALL[memRecallIdx];
            var opts=document.getElementById('memRecallOpts').querySelectorAll('.mem-recall-opt');
            opts.forEach(function(o){o.disabled=true;});
            var fb=document.getElementById('memRecallFb');
            if(pi===q.a){
              memRecallScore++;
              btn.classList.add('correct');
              fb.textContent='Đúng rồi! +1 XP — '+PAIRS[q.a].label+' là “'+q.def+'”.';
            }else{
              btn.classList.add('wrong');
              opts.forEach(function(o){if(o._pair===q.a)o.classList.add('correct');});
              fb.textContent='Chưa đúng — đáp án là '+PAIRS[q.a].label+'.';
            }
            fb.hidden=false;
            var next=document.getElementById('memRecallNext');
            next.textContent=(memRecallIdx===RECALL.length-1)?'Xem kết quả →':'Câu tiếp theo →';
            next.hidden=false;
          }
          async function memWin(){
            memDone=true;
            var recallXp=memRecallScore; /* nhớ lại tối đa 4 XP */
            var xp=memFlipXp+recallXp; /* tổng tối đa 10 XP */
            document.getElementById('memWinText').textContent='Bạn tìm đủ 4 cặp chỉ sau '+memTurns+' lượt lật — lật thẻ '+memFlipXp+'/6 XP · nhớ lại '+recallXp+'/4 XP · tổng '+xp+' XP!';
            document.getElementById('memRecall').hidden=true;
            document.getElementById('memWin').classList.add('show');
            var _mi=document.querySelector('#memWin img');if(_mi){_mi.classList.remove('celebrate-fastie');void _mi.offsetWidth;_mi.classList.add('celebrate-fastie');}
            confettiBurst();
            showToast('Hoàn thành Lật thẻ 4C! +'+xp+' XP');
            if(currentUser&&sb){
              try{
                var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-lat-the-4c',score:PAIRS.length,total:PAIRS.length,xp_earned:xp});
                if(r.error)throw r.error;
                refreshMyStats();renderRanking('individual');
              }catch(e){/* điểm đã hiển thị trên giao diện */}
            }
          }
          document.getElementById('memRecallNext').addEventListener('click',function(){
            if(memRecallIdx===RECALL.length-1){memWin();}
            else{memRecallIdx++;renderRecallQ();}
          });
          document.getElementById('memReplay').addEventListener('click',memBuild);
          document.getElementById('backMenu').addEventListener('click',showGameMenu);
          memBuild();
          }
          function startStageGame(){
            if(bestPassScoreFor('mini-game-vuot-ai-4c',10)>0){showToast('Bạn đã đạt '+bestPassScoreFor('mini-game-vuot-ai-4c',10)+'/10 ở game này rồi');showGameMenu();return;}
            if(isQuizLocked('mini-game-vuot-ai-4c')){showToast('Bạn cần xem lại hết bài học 4C trước khi chơi lại');closeActivity();switchView('route');showDevScreen(primaryDevScreen());return;}
            var STAGES=[
              {icon:'⚡',code:'C1',name:'Chủ động',color:'#e84924',soft:'#ffe7df',qs:[{q:'Một khách hàng vừa bước vào cửa hàng, nhưng bạn đang hỗ trợ một khách khác tại quầy. Bạn sẽ làm gì?',tip:'Chủ động ghi nhận khách mới, đồng thời không bỏ dở trách nhiệm với khách đang phục vụ.',opts:['Chào và hướng dẫn khách mới vào ghế chờ và báo sẽ hỗ trợ ngay, đồng thời tiếp tục phục vụ khách đang sửa máy','Tiếp tục làm việc, chờ khách mới tự lên tiếng','Bỏ khách đang phục vụ để chạy ngay sang khách mới','Hẹn khách mới hôm khác quay lại khi cửa hàng vắng hơn'],a:0,why:'Chủ động tiếp đón ngay từ giây đầu — đồng thời khéo léo hẹn khách mới chờ một chút thay vì bỏ dở khách đang phục vụ.'},{q:'Một chị khách đứng nhìn quanh cửa hàng, có vẻ đang tìm người giúp đỡ mà chưa mở lời. Bạn sẽ làm gì?',tip:'Quan sát và chủ động hỏi thăm trước khi khách phải lên tiếng.',opts:['Đứng quan sát thêm xem chị cần gì rồi tính','Chủ động đến hỏi: “Dạ chị cần em hỗ trợ gì ạ? - Mình đến sửa máy hay lấy máy ạ?”','Tiếp tục việc của mình, khách cần sẽ tự gọi','Chờ chị khách tự đến quầy rồi mới tiếp đón'],a:1,why:'Đừng đợi khách mở lời — chủ động hỏi thăm thể hiện sự quan tâm chân thành.'},{q:'Khách hỏi về một lỗi mà bạn chưa chắc chắn nguyên nhân. Bạn sẽ hành động thế nào?',tip:'Chủ động không có nghĩa là đoán mò — minh bạch và hẹn mốc cập nhật cụ thể.',opts:['Đoán nhanh một nguyên nhân để khách yên tâm trước','Chuyển ngay cho đồng nghiệp xử lý','Nhận máy và bảo khi nào xong sẽ gọi, không hẹn thời gian cụ thể','Trực tiếp hỏi thăm thêm và tình trạng máy, xin khách thêm thời gian kiểm tra kỹ máy trước khi đưa ra kết quả cuối'],a:3,why:'Đoán mò nghe có vẻ “chủ động” nhưng rất nguy hiểm — hỏi thêm tình trạng máy và xin thời gian kiểm tra kỹ trước khi kết luận mới là chuyên nghiệp.'},{q:'Trong lúc sửa máy, bạn phát hiện thêm một lỗi khác ngoài lỗi khách đã báo. Bạn sẽ làm gì?',tip:'Chủ động báo khách trước khi phát sinh thêm chi phí — minh bạch tạo niềm tin.',opts:['Tự sửa luôn lỗi đó rồi cộng tiền vào hóa đơn lúc giao máy','Bỏ qua lỗi đó, chỉ sửa đúng lỗi khách đã báo','Đợi đến lúc giao máy mới nói về lỗi phát sinh thêm','Liên hệ khách ngay, nói rõ lỗi phát sinh và chi phí, chỉ sửa tiếp khi khách đồng ý'],a:3,why:'Tự sửa rồi tính tiền sau khiến khách bị động và mất niềm tin — báo trước, được khách đồng ý rồi mới sửa thêm.'}]},
              {icon:'😊',code:'C2',name:'Cười',color:'#0f766e',soft:'#dceee9',qs:[{q:'Khách tỏ vẻ khó chịu vì chờ đợi quá lâu. Bạn sẽ làm gì?',tip:'Khách cần biết thiết bị của mình đang ở đâu — cập nhật chủ động với nụ cười.',opts:['Giải thích dài dòng vì sao hôm nay đông khách','Tươi cười và cập nhật tiến độ: “Máy mình đang ở bước kiểm tra cuối ạ!”','Im lặng, cố làm nhanh hơn mà không nói gì','Hẹn khách quay lại lấy máy vào hôm sau để khỏi phải chờ'],a:1,why:'Giải thích dài dòng nghe như biện minh — nụ cười thân thiện + cập nhật tiến độ cụ thể mới xoa dịu được.'},{q:'Khách nhăn mặt khi nghe báo giá sửa chữa. Bạn sẽ phản ứng thế nào?',tip:'Chuyên nghiệp không có nghĩa là nghiêm nghị — nụ cười nhẹ + minh bạch từng khoản.',opts:['Giữ vẻ mặt nghiêm túc cho chuyên nghiệp','Cười lớn, pha trò cho không khí nhẹ nhàng','Giảm giá ngay để khách đỡ khó chịu','Cười nhẹ và giải thích rõ từng khoản chi phí khi sửa'],a:3,why:'Nghiêm mặt dễ khiến khách thêm căng thẳng — nụ cười nhẹ kèm giải thích minh bạch từng khoản mới tạo niềm tin.'},{q:'Một khách lớn tuổi đến sửa máy, nghe không rõ và hỏi đi hỏi lại nhiều lần. Bạn sẽ làm gì?',tip:'Nụ cười và sự kiên nhẫn khiến khách lớn tuổi cảm thấy được tôn trọng.',opts:['Trả lời nhanh cho xong vì còn nhiều khách đang chờ','Nhờ khách khác đang chờ giải thích hộ cho nhanh','Mỉm cười, nói chậm và rõ, nhắc lại từng ý cho đến khi khách hiểu','Bảo khách để máy lại, hôm sau quay lại nghe kết quả'],a:2,why:'Vội vàng hay nhờ người khác giải thích đều khiến khách thấy mình làm phiền — cười, nói chậm và nhắc lại đến khi khách hiểu mới là chăm sóc thật sự.'}]},
              {icon:'👋',code:'C3',name:'Chào',color:'#b97f10',soft:'#faecc9',qs:[{q:'Khách đã nhận máy xong và chuẩn bị ra về. Bạn sẽ làm gì?',tip:'Chào khi đưa khách về — khép lại trải nghiệm một cách trọn vẹn.',opts:['Mở cửa và chào tạm biệt khách: “Dạ em chào anh/chị ạ!”','Cứ để khách tự ra về, tiếp tục công việc dang dở','Gật đầu nhẹ, không nói gì thêm','Tiễn khách ra cửa trong im lặng'],a:0,why:'Đừng để khách ra về trong im lặng — lời chào tạm biệt ấm áp là dấu chấm đẹp cho trải nghiệm.'},{q:'Khách tham khảo xong nhưng quyết định chưa sửa và ra về. Bạn sẽ làm gì?',tip:'Trân trọng cả khi khách chưa mua — hôm nay chưa sửa, mai họ sẽ nhớ thái độ của bạn.',opts:['Không nói gì, khách không mua thì thôi','Hỏi dồn: “Sao anh không sửa ạ?”','Cảm ơn và mời quay lại: “Khi nào cần anh ghé em nhé! Hoặc liên hệ với tổng đài bên em để được hỗ trợ nhanh nhất ạ”','Nhấn mạnh giá hôm nay đang ưu đãi để khách đổi ý'],a:2,why:'Thái độ trân trọng ngay cả khi khách chưa mua — đó là cách gieo niềm tin cho lần quay lại sau.'},{q:'Khách quay lại cửa hàng lấy máy sau thời gian gửi sửa. Bạn sẽ chào đón thế nào?',tip:'Chào đúng thời điểm + hỏi rõ nhu cầu — khách quay lại cũng cần được đón tiếp như khách mới.',opts:['Chào và hỏi thăm: “Dạ anh/chị đến lấy máy phải không ạ? Mình cho em xin phiếu sửa máy để em tìm máy giúp mình nhé!”','Hỏi thẳng mã phiếu rồi quay vào tìm, không chào hỏi gì thêm','Bảo khách tự đọc số thứ tự rồi ngồi chờ gọi tên','Để khách tự ra khu vực máy đã sửa xong để tự tìm máy của mình'],a:0,why:'Khách quay lại lấy máy vẫn cần một lời chào ấm áp và sự hướng dẫn rõ ràng — để khách tự loay hoay là thiếu tôn trọng.'}]}
            ];
            var si=0,qi=0,correct=0;
            var totalQ=STAGES.reduce(function(n,s){return n+s.qs.length;},0);
            function stageMapHTML(curIdx,fastieIdx){
              var nodes=STAGES.map(function(s,i){
                var st=i<curIdx?'done':(i===curIdx?'current':'locked');
                return '<div class="j-node '+st+'" style="--pc:'+s.color+';--ps:'+s.soft+'"><span class="j-node-icon">'+s.icon+'</span><span class="j-node-name">\u1ea2i '+(i+1)+'</span><span class="j-node-sub">'+s.name+'</span></div>';
              }).join('');
              nodes+='<div class="j-node goal '+(curIdx>=STAGES.length?'current':'locked')+'" style="--pc:#b97f10;--ps:#faecc9"><span class="j-node-icon">\ud83c\udfc5</span><span class="j-node-name">\u0110\u00edch</span><span class="j-node-sub">Huy hi\u1ec7u 4C</span></div>';
              var fi=fastieIdx==null?curIdx:fastieIdx;
              var left=(12.5+25*fi);
              return '<div class="journey"><div class="journey-path"></div><div class="j-nodes">'+nodes+'</div><div class="j-fastie" id="jFastie" style="left:calc('+left+'% - 27px)"><img src="assets/fastie-wave.webp" alt="S\u00f3c Fastie"></div></div>';
            }
            async function loadStageProgress(){
              var done=new Set();
              if(!currentUser||!sb)return done;
              try{
                var r=await sb.from('quiz_attempts').select('lesson_id,score,total').eq('user_id',currentUser.id);
                (r.data||[]).forEach(function(at){
                  var m=/^mini-game-vuot-ai-4c-ai-(\d)$/.exec(at.lesson_id||'');
                  if(m)done.add(+m[1]-1);
                  if(at.lesson_id==='mini-game-vuot-ai-4c')STAGES.forEach(function(_,i){done.add(i)});
                });
              }catch(e){}
              return done;
            }
            async function stageIntro(){
              var card=document.querySelector('.activity-card');if(card)card.classList.add('wide');
              activityTitle.textContent='Mini-game · V\u01b0\u1ee3t \u1ea3i 4C';
              var done=await loadStageProgress();
              var cur=0;while(cur<STAGES.length&&done.has(cur))cur++;
              var startLabel=cur>=STAGES.length?'Ch\u01a1i l\u1ea1i t\u1eeb \u0111\u1ea7u':(cur===0?'B\u1eaft \u0111\u1ea7u ca l\u00e0m vi\u1ec7c':'Ti\u1ebfp t\u1ee5c \u1ea3i '+(cur+1)+' \u00b7 '+STAGES[cur].name);
              activityBody.innerHTML='<button class="linklike" id="backMenu2" type="button">\u2039 Ch\u1ecdn game kh\u00e1c</button><p class="mem-intro">H\u00f3a th\u00e2n th\u00e0nh <b>Chi\u1ebfn binh FASTCARE</b>! V\u01b0\u1ee3t qua <b>3 c\u1eeda \u1ea3i</b> \u2014 10 t\u00ecnh hu\u1ed1ng th\u1ef1c t\u1ebf t\u1ea1i c\u1eeda h\u00e0ng \u2014 \u0111\u1ec3 nh\u1eadn <b>\ud83c\udfc5 Huy hi\u1ec7u Nh\u00e2n vi\u00ean 4C</b>. S\u00f3c Fastie s\u1ebd nh\u1ea3y theo t\u1eebng \u1ea3i b\u1ea1n v\u01b0\u1ee3t qua!</p>'+stageMapHTML(cur,cur)+'<button class="primary" id="stageStart" type="button">'+startLabel+'</button>';
              document.getElementById('backMenu2').addEventListener('click',showGameMenu);
              document.getElementById('stageStart').addEventListener('click',function(){si=cur>=STAGES.length?0:cur;showStageHead();});
            }
            function showStageHead(){
              var s=STAGES[si];
              activityTitle.textContent='Mini-game · Ải '+(si+1)+' '+s.name;
              activityBody.innerHTML='<div class="stage-banner" style="--pc:'+s.color+';--ps:'+s.soft+'"><span class="stage-big-icon">'+s.icon+'</span><div><h3>Ải '+(si+1)+' · '+s.name+'</h3><p>'+s.code+' — '+({ 'Chủ động':'Ghi nhận và tiếp đón khách đúng lúc','Cười':'Tạo thiện cảm khi khách phải chờ','Chào':'Chào khách đúng thời điểm','Cảm ơn':'Khép lại trải nghiệm bằng sự trân trọng' })[s.name]+'</p></div></div><p class="mem-intro">Ải này có <b>'+s.qs.length+' tình huống</b>. Chọn đáp án đúng nhất nhé!</p>'+stageMapHTML(si,si)+'<button class="primary" id="stageGo" type="button">Vào ải</button>';
              document.getElementById('stageGo').addEventListener('click',function(){qi=0;showSimQ();});
            }
            function showSimQ(){
              var s=STAGES[si],q=s.qs[qi];
              activityTitle.textContent='FASTCARE – Chiến binh FASTCARE';
              var letters=['A','B','C','D'];
              var qNum=0;STAGES.slice(0,si).forEach(function(s){qNum+=s.qs.length});qNum+=qi+1;
              var simImg=(typeof SIM_IMGS!=='undefined'&&SIM_IMGS[qNum-1])?SIM_IMGS[qNum-1]:'';
              var opts=q.opts.map(function(o,i){
                return '<button class="sim-act" data-i="'+i+'" type="button"><span class="sim-act-letter">'+letters[i]+'</span><span class="sim-act-text">'+o+'</span></button>';
              }).join('');
              activityBody.innerHTML=
              '<div class="sim-game" style="--pc:'+s.color+';--ps:'+s.soft+'">'+
                '<div class="sim-top-line"><span class="sim-stage-line">Ải '+(si+1)+'/'+STAGES.length+' · '+s.name+'</span><span class="sim-stage-badge">✅ <span id="simScore">'+correct+'</span>/'+totalQ+'</span></div>'+
                '<div class="sim-qa-row">'+
                  '<div class="sim-qcard">'+
                    '<div class="sim-q-head">'+(simImg?'<img class="sim-q-thumb" src="'+simImg+'" alt="Hình minh họa tình huống">':'')+'<span class="sim-q-pill">Câu hỏi '+qNum+'</span></div>'+
                    '<p class="sim-q-text">'+q.q+'</p>'+
                  '</div>'+
                  (simImg?'<figure class="sim-q-fig"><img src="'+simImg+'" alt="Hình minh họa tình huống câu hỏi '+qNum+'"><figcaption>Ải '+(si+1)+' · '+s.name+'</figcaption></figure>':'')+
                '</div>'+
                '<div class="sim-actions">'+opts+'</div>'+
                '<button class="primary sim-submit" id="simSubmit" type="button" disabled>HOÀN THÀNH NHIỆM VỤ →</button>'+
                '<div id="simFb"></div>'+
              '</div>';
              var picked=-1;
              var submitBtn=document.getElementById('simSubmit');
              activityBody.querySelectorAll('.sim-act').forEach(function(b){
                b.addEventListener('click',function(){
                  if(b.disabled)return;
                  activityBody.querySelectorAll('.sim-act').forEach(function(x){x.classList.remove('sel');});
                  b.classList.add('sel');
                  picked=+b.getAttribute('data-i');
                  submitBtn.disabled=false;
                });
              });
              submitBtn.addEventListener('click',function(){submitSim(q,picked);});
            }
            function submitSim(q,picked){
              if(picked<0){showToast('Hãy chọn một đáp án trước nhé!');return;}
              var ok=picked===q.a;
              activityBody.querySelectorAll('.sim-act').forEach(function(b){
                b.disabled=true;
                var i=+b.getAttribute('data-i');
                if(i===q.a)b.classList.add('good');
                else if(i===picked)b.classList.add('bad');
              });
              if(ok){correct++;var sc=document.getElementById('simScore');if(sc)sc.textContent=correct;}
              var moreQ=qi+1<STAGES[si].qs.length, moreS=si+1<STAGES.length;
              var submitBtn=document.getElementById('simSubmit');if(submitBtn)submitBtn.style.display='none';
              document.getElementById('simFb').innerHTML=
                '<div class="stage-result '+(ok?'ok':'bad')+'">'+(ok?'✅ Chính xác! +1 XP':'❌ Chưa đúng rồi')+'</div>'+
                '<p class="stage-why">💡 '+q.why+'</p>'+'<div class="sim-tip"><b>Mẹo văn hoá:</b> '+q.tip+'</div>'+
                '<button class="primary sim-submit" id="simNext" type="button">'+(moreQ?'Câu tiếp theo':(moreS?'Qua ải tiếp theo →':'Xem hành trình 🏅'))+'</button>';
              document.getElementById('simNext').addEventListener('click',function(){
                if(moreQ){qi++;showSimQ();}
                else{showStageDone();}
              });
            }
            function showStageDone(){
              var s=STAGES[si];
              var moreS=si+1<STAGES.length;
              if(currentUser&&sb){sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-vuot-ai-4c-ai-'+(si+1),score:s.qs.length,total:s.qs.length,xp_earned:0}).then(function(){},function(){});}
              activityTitle.textContent='Mini-game · Qua \u1ea3i!';
              activityBody.innerHTML='<div class="journey-done"><h3>'+(moreS?'V\u01b0\u1ee3t \u1ea3i '+(si+1)+' \u00b7 '+s.name+'!':'\ud83c\udf89 Ch\u00fac m\u1eebng b\u1ea1n \u0111\u00e3 ho\u00e0n th\u00e0nh!')+'</h3><p>'+s.icon+(moreS?' L\u00e0m t\u1ed1t l\u1eafm chi\u1ebfn binh! Fastie nh\u1ea3y l\u00ean \u1ea3i ti\u1ebfp theo nh\u00e9!':' B\u1ea1n \u0111\u00e3 v\u01b0\u1ee3t qua c\u1ea3 3 \u1ea3i nh\u01b0 m\u1ed9t chi\u1ebfn binh FASTCARE th\u1ef1c th\u1ee5! Fastie nh\u1ea3y v\u1ec1 \u0111\u00edch nh\u1eadn huy hi\u1ec7u nh\u00e9!')+'</p>'+stageMapHTML(si+1,si)+'<button class="primary sim-submit" id="stNextStage" type="button">'+(moreS?'V\u00e0o \u1ea3i ti\u1ebfp theo \u2192':'Nh\u1eadn huy hi\u1ec7u \ud83c\udfc5')+'</button></div>';
              var jf=document.getElementById('jFastie');
              setTimeout(function(){
                if(!jf||!document.body.contains(jf))return;
                var nl=(12.5+25*(si+1));
                jf.style.left='calc('+nl+'% - 27px)';jf.classList.add('hop');
                setTimeout(function(){jf.classList.remove('hop')},750);
              },160);
              document.getElementById('stNextStage').addEventListener('click',function(){if(moreS){si++;showStageHead();}else{showFinal();}});
            }
            async function showFinal(){
              var card=document.querySelector('.activity-card');if(card)card.classList.remove('wide');
              activityTitle.textContent='Mini-game · Huy hiệu 4C';
              var _stPassed=correct>=passScoreFor(totalQ);
              var xp=_stPassed?correct:0; /* mỗi câu đúng = 1 XP, tối đa 10 XP — chỉ khi đạt từ 8/10 */
              if(!_stPassed)setReviewLock('mini-game-vuot-ai-4c');
              var _dg=xpDeltaFor('mini-game-vuot-ai-4c',correct);
              var msg=_stPassed?(correct===totalQ?'Hoàn hảo! Bạn xử lý đúng cả '+totalQ+' tình huống như một chiến binh FASTCARE thực thụ!':'Bạn xử lý đúng '+correct+'/'+totalQ+' tình huống — đã đạt, nhận huy hiệu 4C!'):'Bạn xử lý đúng '+correct+'/'+totalQ+' tình huống — cần từ 8/10 để hoàn thành, hãy xem lại bài học 4C rồi chơi lại nhé!';
              activityBody.innerHTML='<div class="badge-win"><img class="celebrate-fastie" src="assets/fastie-celebrate.webp" alt="Sóc Fastie ăn mừng chiến thắng"><div class="badge-medal">🏅</div><h3>'+(_stPassed?'Huy hiệu Nhân viên 4C':'Chưa đạt 8/10')+'</h3><p>'+msg+'</p><p class="badge-xp">'+(_stPassed?('+'+xp+' XP'):('Chưa đạt 8/10 · +0 XP'))+'</p><div style="display:flex;gap:10px;justify-content:center;margin-top:8px;flex-wrap:wrap">'+(_stPassed?'<button class="secondary" id="stMenu" type="button">Chọn game khác</button>':'<button class="primary" id="stReview" type="button">Xem lại bài học 4C →</button><button class="secondary" id="stMenu" type="button">Chọn game khác</button>')+'</div></div>';
              if(_stPassed)confettiBurst();
              showToast(_stPassed?(_dg>0?('Nhận Huy hiệu 4C! +'+_dg+' XP'):'Nhận Huy hiệu 4C!'):'Chưa đạt 8/10 — xem lại bài học 4C rồi chơi lại nhé');
              if(currentUser&&sb){
                try{
                  var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-vuot-ai-4c',score:correct,total:totalQ,xp_earned:_dg});
                  if(r.error)throw r.error;
                  refreshMyStats();renderRanking('individual');
                }catch(e){}
              }
              var _sr=document.getElementById('stReview');if(_sr)_sr.addEventListener('click',function(){closeActivity();switchView('route');showDevScreen(primaryDevScreen());showToast('Hãy xem lại deck Văn hoá 4C trong Lộ trình rồi chơi lại nhé');});
              document.getElementById('stMenu').addEventListener('click',showGameMenu);
            }
            stageIntro();
          }
          function startDinoGame(){
            if(bestPassScoreFor('mini-game-chay-cung-fastie',10)>0){showToast('Bạn đã đạt '+bestPassScoreFor('mini-game-chay-cung-fastie',10)+'/10 ở game này rồi');showGameMenu();return;}
            if(isQuizLocked('mini-game-chay-cung-fastie')){showToast('Bạn cần xem lại hết bài học 4C trước khi chơi lại');closeActivity();switchView('route');showDevScreen(primaryDevScreen());return;}
            activityTitle.textContent='Mini-game · Chạy cùng Fastie';
            var card=document.querySelector('.activity-card');if(card)card.classList.add('wide');
            /* Kem 11/11: game chạy bộ kiểu Khủng long cho 4C Nội bộ — Fastie chạy, xương rồng = trạm câu hỏi, đúng thì xương rồng hạ xuống, sai mất 1 tim, mất hết 3 tim thì chơi lại từ đầu. 10 trạm = 10 câu (5 kiến thức + 5 tình huống), tối đa 10 XP. */
            var DQ=[
              {q:'Theo Văn hoá 4C nội bộ, "Chủ động" được thể hiện qua hành vi nào sau đây?',opts:['Đợi có người nhắc mới bắt đầu làm','Hoàn thành công việc đúng tiến độ','Chỉ làm phần việc của mình','Báo cáo vấn đề sau khi sự cố đã xảy ra'],a:1,why:'Chủ động là hoàn thành việc đúng tiến độ, không đợi ai nhắc.'},
              {q:'Đồng nghiệp cùng ca đang ôm một đống việc, mặt mày căng thẳng, còn bạn vừa xong việc của mình. Bạn làm gì?',opts:['Tranh thủ nghỉ ngơi vì mình đã xong việc','Ngồi xem đồng nghiệp làm, không can thiệp','Chủ động ngỏ ý: “Để mình phụ bạn một tay nhé!”','Báo với quản lý là đồng nghiệp làm chậm'],a:2,why:'Thấy đồng nghiệp cần là giúp; một câu ngỏ ý đúng lúc làm nhẹ cả ca làm.'},
              {q:'Theo Văn hoá 4C nội bộ, nụ cười có vai trò gì?',opts:['Xây dựng hình ảnh môi trường làm việc tươi vui, năng động','Chỉ để tạo ấn tượng với cấp trên','Chỉ cần cười khi có khách đến thăm','Không quan trọng, miễn là làm việc tốt'],a:0,why:'Nụ cười xây dựng hình ảnh môi trường làm việc tươi vui, năng động.'},
              {q:'Bạn phát hiện đồng nghiệp làm sai một bước trong quy trình, cần góp ý để họ sửa. Bạn góp ý thế nào?',opts:['Chỉ ra lỗi thật gay gắt để họ nhớ','Nhắc khéo trước mặt cả nhóm cho mọi người cùng rút kinh nghiệm','Im lặng, để họ tự phát hiện ra lỗi','Mỉm cười và góp ý bằng thái độ dễ chịu, chỉ rõ cách làm đúng'],a:3,why:'Góp ý bằng thái độ dễ chịu thì đồng nghiệp mới nghe và sửa được.'},
              {q:'Theo Văn hoá 4C nội bộ, khi đến công ty bạn nên chào ai?',opts:['Chỉ chào cấp trên của mình','Chỉ chào đồng nghiệp cùng phòng','Chào đầy đủ từ nhân viên bảo vệ, tạp vụ, đồng nghiệp ngang cấp đến cấp trên','Không cần chào ai, cứ vào làm việc'],a:2,why:'Chào hỏi đầy đủ mọi người, từ bảo vệ, tạp vụ đến cấp trên.'},
              {q:'Sáng nay bạn đến công ty, gặp bác bảo vệ ở cổng, rồi gặp chị tạp vụ đang lau sàn ở sảnh. Bạn làm gì?',opts:['Chào bác bảo vệ và chị tạp vụ rồi mới vào chỗ làm','Cúi đầu đi thẳng vào chỗ làm, không làm phiền mọi người','Chỉ chào bác bảo vệ, vì chị tạp vụ đang bận làm việc','Đợi đến khi gặp đồng nghiệp cùng phòng mới chào'],a:0,why:'Chào hỏi đầy đủ là ghi nhận sự hiện diện của nhau, dù là ai.'},
              {q:'Theo Văn hoá 4C nội bộ, bạn nên cảm ơn đồng nghiệp trong trường hợp nào?',opts:['Chỉ khi họ giúp một việc lớn','Ngay cả với những hỗ trợ nhỏ nhất như mở cửa, chuyển tiếp thông tin, góp ý tài liệu','Chỉ khi họ làm thay ca cho mình','Không cần cảm ơn vì đó là trách nhiệm của họ'],a:1,why:'Cảm ơn chân thành cả những hỗ trợ nhỏ nhất: đó là văn hoá ghi nhận nhau.'},
              {q:'Bạn đang bê một chồng hồ sơ nặng, đồng nghiệp giữ cửa giúp bạn đi qua. Bạn làm gì?',opts:['Đi qua luôn, vì đó là phép lịch sự bình thường','Gật đầu nhẹ rồi đi tiếp cho nhanh','Để sau rồi cảm ơn chung một lần cho tiện','Cảm ơn chân thành ngay lúc đó: “Cảm ơn bạn nhé!”'],a:3,why:'Một lời cảm ơn đúng lúc khiến người giúp mình thấy được trân trọng.'},
              {q:'Khi có thông tin mới (quy định, lịch làm việc, thay đổi...), hành vi "Chủ động" là gì?',opts:['Chia sẻ cho cả nhóm ngay thay vì đợi ai hỏi','Giữ cho riêng mình, ai hỏi mới nói','Chỉ nói với người thân thiết trong nhóm','Đợi cấp trên thông báo rồi mới chia sẻ'],a:0,why:'Có thông tin mới thì chia sẻ cho cả nhóm thay vì đợi ai hỏi.'},
              {q:'Trong nhóm chat nội bộ, có bạn hỏi một vấn đề mà bạn vừa mới tìm ra cách giải quyết. Bạn làm gì?',opts:['Không trả lời, để bạn tự tìm hiểu thêm','Trả lời ngắn gọn, khô khan cho nhanh','Trả lời nhẹ nhàng và chia sẻ cách làm cho cả nhóm cùng biết','Nhắn riêng cho bạn đó, không chia sẻ trong nhóm'],a:2,why:'Chia sẻ cách làm + giọng điệu nhẹ nhàng là vừa Chủ động vừa Cười.'}
            ];
            var di=0,hearts=3,xp=0,tried=false,runState='idle',raf=null,lastTs=0,cactusX=0,groundOff=0,SPEED=320;
            var TRIGGER=150,CROSS_TIME=2.2;
            var CACTUS_SVG='<svg viewBox="0 0 64 104" width="52" height="86" aria-hidden="true"><g fill="#3f7d32"><rect x="25" y="12" width="14" height="92" rx="7"/><rect x="8" y="48" width="11" height="30" rx="5.5"/><rect x="8" y="58" width="22" height="11" rx="5.5"/><rect x="45" y="36" width="11" height="32" rx="5.5"/><rect x="34" y="46" width="22" height="11" rx="5.5"/></g></svg>';
            activityBody.innerHTML=
              '<button class="linklike" id="dinoBack" type="button">‹ Chọn game khác</button>'+
              '<p class="mem-intro">Fastie chạy tự động! Gặp <b>xương rồng</b> thì dừng lại trả lời câu hỏi 4C Nội bộ. Trả lời đúng, xương rồng hạ xuống để chạy tiếp. Sai thì mất 1 tim — mất hết <b>3 tim</b> thì chơi lại từ đầu. Hoàn thành 10 trạm được <b>+10 XP</b>!</p>'+
              '<div class="dino-hud"><span class="dino-hearts" id="dinoHearts">❤️❤️❤️</span><span class="dino-station">Trạm <b id="dinoStation">1</b>/10</span><span class="dino-xp">⭐ <b id="dinoXp">0</b> XP</span></div>'+
              '<div class="dino-track" id="dinoTrack"><div class="dino-ground" id="dinoGround"></div><img class="dino-fastie" id="dinoFastie" src="assets/fastie-celebrate.webp" alt="Sóc Fastie đang chạy"><div class="dino-cactus" id="dinoCactus" hidden><span class="dino-cactus-num" id="dinoCactusNum">1</span>'+CACTUS_SVG+'</div><div class="dino-finish" id="dinoFinish" hidden><span class="dino-finish-flag">🏁</span>'+CACTUS_SVG+'</div></div>'+
              '<div class="dino-start" id="dinoStart"><button class="primary" id="dinoStartBtn" type="button">▶ Bắt đầu chạy</button></div>'+
              '<div class="dino-q" id="dinoQ" hidden></div>'+
              '<div class="dino-end" id="dinoEnd" hidden></div>';
            var track=document.getElementById('dinoTrack'),ground=document.getElementById('dinoGround'),cactus=document.getElementById('dinoCactus'),qPanel=document.getElementById('dinoQ'),endEl=document.getElementById('dinoEnd'),startBox=document.getElementById('dinoStart'),heartsEl=document.getElementById('dinoHearts'),stationEl=document.getElementById('dinoStation'),xpEl=document.getElementById('dinoXp');
            function updateHud(){heartsEl.textContent='❤️'.repeat(Math.max(0,hearts))+'🤍'.repeat(Math.max(0,3-hearts));stationEl.textContent=di+1;xpEl.textContent=xp;}
            function dinoStop(){if(raf){cancelAnimationFrame(raf);raf=null;}}
            function trackW(){return track.clientWidth||600;}
            function dinoStart(){di=0;hearts=3;xp=0;tried=false;groundOff=0;runState='idle';updateHud();qPanel.hidden=true;endEl.hidden=true;startBox.hidden=true;cactus.hidden=true;var fin=document.getElementById('dinoFinish');if(fin)fin.hidden=true;var fe=document.getElementById('dinoFastie');if(fe)fe.style.left='';track.classList.remove('paused');dinoSpawn();}
            function dinoSpawn(){var w=trackW();SPEED=Math.max(90,(w-TRIGGER)/CROSS_TIME);cactusX=w;cactus.style.left=cactusX+'px';cactus.hidden=false;cactus.classList.remove('sink');document.getElementById('dinoCactusNum').textContent=di+1;runState='running';track.classList.remove('paused');lastTs=0;dinoStop();raf=requestAnimationFrame(dinoTick);}
            function dinoTick(ts){if(runState!=='running')return;if(!document.body.contains(track)){runState='idle';return;}if(!lastTs)lastTs=ts;var dt=Math.min(0.05,(ts-lastTs)/1000);lastTs=ts;var dx=SPEED*dt;cactusX-=dx;groundOff+=dx;cactus.style.left=cactusX+'px';ground.style.backgroundPositionX=(-groundOff)+'px';if(cactusX<=TRIGGER){runState='paused';track.classList.add('paused');dinoAsk();return;}raf=requestAnimationFrame(dinoTick);}
            function dinoAsk(){
              var q=DQ[di];tried=false;
              var letters=['A','B','C','D'];
              var opts=q.opts.map(function(o,i){
                return '<button class="sim-act" data-i="'+i+'" type="button"><span class="sim-act-letter">'+letters[i]+'</span><span class="sim-act-text">'+o+'</span></button>';
              }).join('');
              qPanel.innerHTML='<div class="sim-qcard" style="--pc:#e84924;--ps:#ffe7df"><div class="sim-q-head"><span class="sim-q-pill">Trạm '+(di+1)+' · Câu hỏi '+(di+1)+'</span></div><p class="sim-q-text">'+q.q+'</p></div><div class="sim-actions">'+opts+'</div><div id="dinoFb"></div>';
              qPanel.hidden=false;
              qPanel.querySelectorAll('.sim-act').forEach(function(b){
                b.addEventListener('click',function(){dinoAnswer(+b.getAttribute('data-i'),b);});
              });
              qPanel.scrollIntoView({block:'nearest'});
            }
            function dinoAnswer(i,btn){
              var q=DQ[di];
              var fb=document.getElementById('dinoFb');
              if(!fb)return;
              var ok=i===q.a;
              if(ok){
                qPanel.querySelectorAll('.sim-act').forEach(function(b){
                  b.disabled=true;
                  if(+b.getAttribute('data-i')===q.a)b.classList.add('good');
                });
                var firstOk=!tried;
                if(firstOk){xp++;updateHud();}
                fb.innerHTML='<div class="stage-result ok">'+(firstOk?'✅ Chính xác! +1 XP':'✅ Chính xác!')+'</div><p class="stage-why">💡 '+q.why+'</p><button class="primary sim-submit" id="dinoNext" type="button">Tiếp tục chạy →</button>';
                document.getElementById('dinoNext').addEventListener('click',function(){dinoContinue();});
              }else{
                hearts--;tried=true;updateHud();
                btn.disabled=true;btn.classList.add('bad');
                if(hearts<=0){
                  qPanel.querySelectorAll('.sim-act').forEach(function(b){
                    b.disabled=true;
                    if(+b.getAttribute('data-i')===q.a)b.classList.add('good');
                  });
                  fb.innerHTML='<div class="stage-result bad">❌ Chưa đúng — mất hết 3 tim!</div><p class="stage-why">💡 '+q.why+'</p>';
                  setTimeout(dinoGameOver,1100);
                }else{
                  fb.innerHTML='<div class="stage-result bad">❌ Chưa đúng — mất 1 tim, còn '+hearts+' tim. Thử lại nhé!</div>';
                }
              }
            }
            function dinoContinue(){
              cactus.classList.add('sink');
              qPanel.hidden=true;
              setTimeout(function(){
                if(!document.body.contains(track))return;
                cactus.hidden=true;cactus.classList.remove('sink');
                if(di>=DQ.length-1){dinoWin();}
                else{di++;dinoSpawn();}
              },600);
            }
            async function dinoWin(){
              runState='over';
              dinoStop();
              /* Kem 11/11: về đích thì Sóc chạy tới xương rồng về đích, rồi mới tung pháo giấy + bảng thắng. */
              var finish=document.getElementById('dinoFinish');
              var fastieEl=document.getElementById('dinoFastie');
              var w=trackW();
              if(finish)finish.hidden=false;
              if(fastieEl)fastieEl.style.left=Math.max(70,w-160)+'px';
              var xpToSave=xp;
              var _dnPassed=xpToSave>=passScoreFor(DQ.length);
              if(!_dnPassed)setReviewLock('mini-game-chay-cung-fastie');
              var _dd=xpDeltaFor('mini-game-chay-cung-fastie',xpToSave);
              if(currentUser&&sb){
                try{
                  var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-chay-cung-fastie',score:xpToSave,total:DQ.length,xp_earned:_dd});
                  if(r.error)throw r.error;
                  refreshMyStats();renderRanking('individual');
                }catch(e){}
              }
              setTimeout(function(){
                if(!document.body.contains(track))return;
                track.classList.add('paused');
                if(_dnPassed)confettiBurst();
                var msg=_dnPassed?(xpToSave===DQ.length?'Hoàn hảo! Bạn chạy qua cả 10 trạm xương rồng và trả lời đúng ngay lần đầu!':'Bạn đã chạy qua cả 10 trạm xương rồng — đúng '+xpToSave+'/10 câu ngay lần đầu. Đã đạt 8/10, game này đã hoàn thành!'):'Bạn đã chạy qua cả 10 trạm xương rồng — đúng '+xpToSave+'/10 câu ngay lần đầu. Cần từ 8/10 để nhận XP, hãy xem lại bài học 4C rồi chơi lại nhé!';
                endEl.innerHTML='<div class="badge-win"><img class="celebrate-fastie" src="assets/fastie-celebrate.webp" alt="Sóc Fastie ăn mừng chiến thắng"><div class="badge-medal">🌵</div><h3>'+(_dnPassed?'Về đích rồi!':'Chưa đạt 8/10')+'</h3><p>'+msg+'</p><p class="badge-xp">'+(_dnPassed?('+'+xpToSave+' XP · 4C Nội bộ'):('Chưa đạt 8/10 · +0 XP'))+'</p><div style="display:flex;gap:10px;justify-content:center;margin-top:8px;flex-wrap:wrap">'+(_dnPassed?'<button class="secondary" id="dinoMenu" type="button">Chọn game khác</button>':'<button class="primary" id="dinoReview" type="button">Xem lại bài học 4C →</button><button class="secondary" id="dinoMenu" type="button">Chọn game khác</button>')+'</div></div>';
                endEl.hidden=false;
                qPanel.hidden=true;
                showToast(_dnPassed?(_dd>0?('Về đích! +'+_dd+' XP'):'Về đích!'):'Chưa đạt 8/10 — xem lại bài học 4C rồi chơi lại nhé');
                var _dr=document.getElementById('dinoReview');if(_dr)_dr.addEventListener('click',function(){dinoStop();closeActivity();switchView('route');showDevScreen(primaryDevScreen());showToast('Hãy xem lại deck Văn hoá 4C trong Lộ trình rồi chơi lại nhé');});
                document.getElementById('dinoMenu').addEventListener('click',function(){dinoStop();showGameMenu();});
              },1250);
            }
            function dinoGameOver(){
              runState='over';
              dinoStop();
              track.classList.add('paused');
              setReviewLock('mini-game-chay-cung-fastie');
              endEl.innerHTML='<div class="badge-win"><div class="badge-medal">💔</div><h3>Mất hết 3 tim!</h3><p>Bạn đã đến trạm '+(di+1)+' và mất hết 3 tim. Đừng nản — xem lại 10 slide 4C rồi chạy lại từ đầu nhé!</p><div style="display:flex;gap:10px;justify-content:center;margin-top:8px;flex-wrap:wrap"><button class="primary" id="dinoReview" type="button">Xem lại bài học 4C →</button><button class="secondary" id="dinoMenu" type="button">Chọn game khác</button></div></div>';
              endEl.hidden=false;
              qPanel.hidden=true;
              var _dr2=document.getElementById('dinoReview');if(_dr2)_dr2.addEventListener('click',function(){dinoStop();closeActivity();switchView('route');showDevScreen(primaryDevScreen());showToast('Hãy xem lại deck Văn hoá 4C trong Lộ trình rồi chơi lại nhé');});
              document.getElementById('dinoMenu').addEventListener('click',function(){dinoStop();showGameMenu();});
            }
            document.getElementById('dinoBack').addEventListener('click',function(){dinoStop();showGameMenu();});
            document.getElementById('dinoStartBtn').addEventListener('click',function(){dinoStart();});
          }
          function startMoodGame(){
          activityTitle.textContent='Mini-game · Khách khó tính';
          var MOOD=[
            {icon:'⚡',color:'#e84924',soft:'#ffe7df',scene:'Một chị khách đứng nhìn quanh cửa hàng, có vẻ đang tìm người giúp đỡ mà chưa mở lời.',opts:['Đứng quan sát thêm xem chị cần gì rồi tính','Chủ động đến hỏi: “Dạ chị cần em hỗ trợ gì ạ? - Mình đến sửa máy hay lấy máy ạ?”','Tiếp tục việc của mình, khách cần sẽ tự gọi','Chờ chị khách tự đến quầy rồi mới tiếp đón'],a:1,why:'Đừng đợi khách mở lời — chủ động hỏi thăm thể hiện sự quan tâm chân thành.'},
            {icon:'😊',color:'#0f766e',soft:'#dceee9',scene:'Khách tỏ vẻ khó chịu vì chờ đợi quá lâu.',opts:['Giải thích dài dòng vì sao hôm nay đông khách','Tươi cười và cập nhật tiến độ: “Máy mình đang ở bước kiểm tra cuối ạ!”','Im lặng, cố làm nhanh hơn mà không nói gì','Hẹn khách quay lại lấy máy vào hôm sau để khỏi phải chờ'],a:1,why:'Giải thích dài dòng nghe như biện minh — nụ cười thân thiện + cập nhật tiến độ cụ thể mới xoa dịu được.'},
            {icon:'😊',color:'#0f766e',soft:'#dceee9',scene:'Khách nhăn mặt khi nghe báo giá sửa chữa.',opts:['Giữ vẻ mặt nghiêm túc cho chuyên nghiệp','Cười lớn, pha trò cho không khí nhẹ nhàng','Giảm giá ngay để khách đỡ khó chịu','Cười nhẹ và giải thích rõ từng khoản chi phí khi sửa'],a:3,why:'Nghiêm mặt dễ khiến khách thêm căng thẳng — nụ cười nhẹ kèm giải thích minh bạch từng khoản mới tạo niềm tin.'},
            {icon:'👋',color:'#b97f10',soft:'#faecc9',scene:'Khách đã nhận máy xong và chuẩn bị ra về.',opts:['Mở cửa và chào tạm biệt khách: “Dạ em chào anh/chị ạ!”','Cứ để khách tự ra về, tiếp tục công việc dang dở','Gật đầu nhẹ, không nói gì thêm','Tiễn khách ra cửa trong im lặng'],a:0,why:'Đừng để khách ra về trong im lặng — lời chào tạm biệt ấm áp là dấu chấm đẹp cho trải nghiệm.'},
            {icon:'🙏',color:'#7c5cbf',soft:'#ece5f9',scene:'Khách tham khảo xong nhưng quyết định chưa sửa và ra về.',opts:['Không nói gì, khách không mua thì thôi','Hỏi dồn: “Sao anh không sửa ạ?”','Cảm ơn và mời quay lại: “Khi nào cần anh ghé em nhé! Hoặc liên hệ với tổng đài bên em để được hỗ trợ nhanh nhất ạ”','Nhấn mạnh giá hôm nay đang ưu đãi để khách đổi ý'],a:2,why:'Thái độ trân trọng ngay cả khi khách chưa mua — đó là cách gieo niềm tin cho lần quay lại sau.'}
          ];
          var MOOD_FACES=['😡','😠','😞','😐','🙂','😄'];
          var MOOD_LABELS=['Rất tệ','Không vui','Hơi khó chịu','Bình thường','Hài lòng','Rất hài lòng'];
          var mi=0,moodCorrect=0,moodVal=3,moodDone=false;
          function moodMeter(){
            var segs='';
            for(var k=0;k<5;k++){segs+='<span class="mood-seg'+(k<moodVal?' on':'')+'"></span>';}
            return '<div class="mood-meter"><span class="mood-face">'+MOOD_FACES[moodVal]+'</span><div class="mood-bar">'+segs+'</div><span class="mood-label">'+MOOD_LABELS[moodVal]+'</span></div>';
          }
          function moodRender(){
            var s=MOOD[mi];
            activityBody.innerHTML='<button class="linklike" id="moodBack" type="button">‹ Chọn game khác</button><p class="mem-intro">Phục vụ vị khách này qua <b>'+MOOD.length+' bước</b> — chọn cách ứng xử đúng để khách vui lên nhé!</p>'+moodMeter()+'<p class="mood-step">Bước '+(mi+1)+'/'+MOOD.length+'</p><div class="mood-scene"><p>'+s.scene+'</p><p class="mood-q">Bạn sẽ làm gì?</p></div><div class="mood-opts" id="moodOpts"></div><p class="mem-recall-fb" id="moodFb" hidden></p><button class="primary" id="moodNext" type="button" hidden></button>';
            var opts=document.getElementById('moodOpts');
            s.opts.forEach(function(t,oi){
              var b=document.createElement('button');
              b.type='button';b.className='mood-opt';
              b.textContent=t;
              b.addEventListener('click',function(){moodAnswer(b,oi);});
              opts.appendChild(b);
            });
            document.getElementById('moodBack').addEventListener('click',showGameMenu);
          }
          function moodAnswer(btn,oi){
            var s=MOOD[mi];
            var opts=document.getElementById('moodOpts').querySelectorAll('.mood-opt');
            opts.forEach(function(o){o.disabled=true;});
            var fb=document.getElementById('moodFb');
            if(oi===s.a){
              moodCorrect++;
              moodVal=Math.min(5,moodVal+1);
              btn.classList.add('correct');
              fb.textContent='Đúng rồi! +2 XP — '+s.why;
            }else{
              moodVal=Math.max(0,moodVal-1);
              btn.classList.add('wrong');
              opts[s.a].classList.add('correct');
              fb.textContent='Chưa đúng — đáp án là: '+s.opts[s.a]+'. '+s.why;
            }
            fb.hidden=false;
            var nx=document.getElementById('moodNext');
            nx.textContent=(mi===MOOD.length-1)?'Xem kết quả →':'Bước tiếp theo →';
            nx.hidden=false;
            nx.addEventListener('click',function(){
              if(mi===MOOD.length-1){moodFinish();}
              else{mi++;moodRender();}
            });
          }
          async function moodFinish(){
            moodDone=true;
            var xp=moodCorrect*2; /* 5 bước × 2 XP, tối đa 10 XP */
            var msg=moodVal>=4?'Khách ra về rất hài lòng — bạn đúng là chiến binh FASTCARE!':(moodVal>=2?'Khách tạm hài lòng — luyện thêm để khách nào cũng vui nhé!':'Khách ra về chưa vui — luyện lại để lần sau tốt hơn nhé!');
            activityBody.innerHTML='<div class="badge-win"><img class="celebrate-fastie" src="assets/fastie-celebrate.webp" alt="Sóc Fastie ăn mừng chiến thắng"><div class="badge-medal">'+MOOD_FACES[moodVal]+'</div><h3>Khách khó tính</h3><p>'+msg+'</p><p>Đúng '+moodCorrect+'/'+MOOD.length+' bước · Tâm trạng khách: '+MOOD_LABELS[moodVal]+'</p><p class="badge-xp">+'+xp+' XP</p><div style="display:flex;gap:10px;justify-content:center;margin-top:8px;flex-wrap:wrap"><button class="primary" id="moodReplay" type="button">Chơi lại</button><button class="secondary" id="moodMenu" type="button">Chọn game khác</button></div></div>';
            confettiBurst();
            showToast('Hoàn thành Khách khó tính! +'+xp+' XP');
            if(currentUser&&sb){
              try{
                var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-khach-kho-tinh',score:moodCorrect,total:MOOD.length,xp_earned:xp});
                if(r.error)throw r.error;
                refreshMyStats();renderRanking('individual');
              }catch(e){}
            }
            document.getElementById('moodReplay').addEventListener('click',function(){mi=0;moodCorrect=0;moodVal=3;moodDone=false;moodRender();});
            document.getElementById('moodMenu').addEventListener('click',showGameMenu);
          }
          moodRender();
          }
          function startSpeedGame(){
          activityTitle.textContent='Mini-game · Đố nhanh 4C';
          var SPEED=[
            {sit:'Khách mới vừa bước vào, bạn đang hỗ trợ một khách khác',a:0},
            {sit:'Chị khách đứng nhìn quanh, chưa mở lời, đang tìm người giúp',a:0},
            {sit:'Khách hỏi về một lỗi mà bạn chưa chắc nguyên nhân',a:0},
            {sit:'Đang sửa máy, phát hiện thêm một lỗi khác',a:0},
            {sit:'Khách tỏ vẻ khó chịu vì chờ đợi quá lâu',a:1},
            {sit:'Khách nhăn mặt khi nghe báo giá sửa chữa',a:1},
            {sit:'Khách lớn tuổi nghe không rõ, hỏi đi hỏi lại',a:1},
            {sit:'Khách đã nhận máy xong, chuẩn bị ra về',a:2},
            {sit:'Khách tham khảo xong, quyết định chưa sửa, ra về',a:3},
            {sit:'Khách quay lại cửa hàng lấy máy sau thời gian gửi sửa',a:2}
          ];
          var C4=[
            {icon:'⚡',label:'Chủ động',color:'#e84924',soft:'#ffe7df'},
            {icon:'😊',label:'Cười',color:'#0f766e',soft:'#dceee9'},
            {icon:'👋',label:'Chào',color:'#b97f10',soft:'#faecc9'},
            {icon:'🙏',label:'Cảm ơn',color:'#7c5cbf',soft:'#ece5f9'}
          ];
          var spIdx=0,spCorrect=0,spCombo=0,spBest=0,spTime=60,spTimer=null,spTimeout=null,spDone=false,spLock=false;
          function speedStop(){if(spTimer){clearInterval(spTimer);spTimer=null;}if(spTimeout){clearTimeout(spTimeout);spTimeout=null;}}
          function speedRender(){
            activityBody.innerHTML='<button class="linklike" id="spBack" type="button">‹ Chọn game khác</button><p class="mem-intro">10 tình huống, <b>60 giây</b> — bấm nhanh chữ C đúng cho từng tình huống!</p><div class="speed-top"><span class="speed-stat">⏱️ <b id="spTime">60</b>s</span><span class="speed-stat">✅ Đúng: <b id="spCorrect">0</b>/10</span><span class="speed-stat">🔥 Combo: <b id="spCombo">0</b></span></div><div class="speed-prog"><div class="speed-prog-fill" id="spProg"></div></div><div class="speed-scene"><p class="speed-step" id="spStep"></p><p class="speed-sit" id="spSit"></p></div><div class="speed-opts" id="spOpts"></div><p class="mem-recall-fb" id="spFb" hidden></p>';
            var opts=document.getElementById('spOpts');
            C4.forEach(function(c,ci){
              var b=document.createElement('button');
              b.type='button';b.className='speed-opt';b.style.setProperty('--pc',c.color);b.style.setProperty('--ps',c.soft);
              b.innerHTML='<span class="mem-icon">'+c.icon+'</span><span>'+c.label+'</span>';
              b.addEventListener('click',function(){speedAnswer(ci);});
              opts.appendChild(b);
            });
            document.getElementById('spBack').addEventListener('click',function(){speedStop();showGameMenu();});
            speedNext();
            spTimer=setInterval(function(){
              if(!document.getElementById('spTime')){speedStop();return;}
              spTime--;
              var t=document.getElementById('spTime');if(t)t.textContent=spTime;
              if(spTime<=0){speedFinish();}
            },1000);
          }
          function speedNext(){
            if(!document.getElementById('spSit'))return;
            spLock=false;
            var s=SPEED[spIdx];
            document.getElementById('spStep').textContent='Tình huống '+(spIdx+1)+'/'+SPEED.length;
            document.getElementById('spSit').textContent=s.sit;
            document.getElementById('spFb').hidden=true;
            document.getElementById('spProg').style.width=(spIdx/SPEED.length*100)+'%';
            var opts=document.getElementById('spOpts').querySelectorAll('.speed-opt');
            opts.forEach(function(o){o.disabled=false;o.classList.remove('correct','wrong');});
          }
          function speedAnswer(ci){
            if(spLock||spDone)return;
            spLock=true;
            var s=SPEED[spIdx];
            var opts=document.getElementById('spOpts').querySelectorAll('.speed-opt');
            var fb=document.getElementById('spFb');
            if(ci===s.a){
              spCorrect++;spCombo++;spBest=Math.max(spBest,spCombo);
              opts[ci].classList.add('correct');
              fb.textContent='Đúng rồi! +1 XP';
            }else{
              spCombo=0;
              opts[ci].classList.add('wrong');
              opts[s.a].classList.add('correct');
              fb.textContent='Chưa đúng — đây là lúc dùng chữ '+C4[s.a].label+'.';
            }
            document.getElementById('spCorrect').textContent=spCorrect;
            document.getElementById('spCombo').textContent=spCombo;
            fb.hidden=false;
            opts.forEach(function(o){o.disabled=true;});
            spTimeout=setTimeout(function(){
              if(spDone||!document.getElementById('spSit'))return;
              spIdx++;
              if(spIdx>=SPEED.length){speedFinish();}
              else{speedNext();}
            },650);
          }
          async function speedFinish(){
            if(spDone)return;
            spDone=true;speedStop();
            var xp=spCorrect; /* mỗi câu đúng 1 XP, tối đa 10 XP */
            activityBody.innerHTML='<div class="badge-win"><img class="celebrate-fastie" src="assets/fastie-celebrate.webp" alt="Sóc Fastie ăn mừng chiến thắng"><div class="badge-medal">⏱️</div><h3>Đố nhanh 4C</h3><p>Bạn trả lời đúng '+spCorrect+'/'+SPEED.length+' tình huống trong 60 giây · Combo cao nhất: '+spBest+'</p><p class="badge-xp">+'+xp+' XP</p><div style="display:flex;gap:10px;justify-content:center;margin-top:8px;flex-wrap:wrap"><button class="primary" id="spReplay" type="button">Chơi lại</button><button class="secondary" id="spMenu" type="button">Chọn game khác</button></div></div>';
            confettiBurst();
            showToast('Hoàn thành Đố nhanh 4C! +'+xp+' XP');
            if(currentUser&&sb){
              try{
                var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-do-nhanh-4c',score:spCorrect,total:SPEED.length,xp_earned:xp});
                if(r.error)throw r.error;
                refreshMyStats();renderRanking('individual');
              }catch(e){}
            }
            document.getElementById('spReplay').addEventListener('click',function(){spIdx=0;spCorrect=0;spCombo=0;spBest=0;spTime=60;spDone=false;speedRender();});
            document.getElementById('spMenu').addEventListener('click',showGameMenu);
          }
          speedRender();
          }
          function startOrderGame(){
          activityTitle.textContent='Mini-game · Xếp trình tự 4C';
          var ORDER=[
            {icon:'👋',label:'Chào',color:'#b97f10',soft:'#faecc9'},
            {icon:'😊',label:'Cười',color:'#0f766e',soft:'#dceee9'},
            {icon:'⚡',label:'Chủ động',color:'#e84924',soft:'#ffe7df'},
            {icon:'🙏',label:'Cảm ơn',color:'#7c5cbf',soft:'#ece5f9'}
          ];
          /* Thứ tự đúng (Luke đề xuất, Kem/sếp chốt lại): Chào → Cười → Chủ động → Cảm ơn */
          var CORRECT=[0,1,2,3];
          var picked=[];
          function orderRender(){
            activityBody.innerHTML='<button class="linklike" id="ordBack" type="button">‹ Chọn game khác</button><p class="mem-intro">Một vị khách vừa bước vào cửa hàng. Xếp <b>4 chữ C</b> theo đúng trình tự phục vụ khách — bấm lần lượt từng thẻ theo thứ tự bạn chọn!</p><div class="order-picked" id="ordPicked"></div><div class="order-grid" id="ordGrid"></div><p class="mem-recall-fb" id="ordFb" hidden></p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="primary" id="ordCheck" type="button" disabled>Kiểm tra thứ tự</button><button class="secondary" id="ordReset" type="button">Xếp lại</button></div>';
            var grid=document.getElementById('ordGrid');
            var order=[0,1,2,3];
            for(var k=order.length-1;k>0;k--){var j=Math.floor(Math.random()*(k+1));var t=order[k];order[k]=order[j];order[j]=t;}
            order.forEach(function(oi){
              var c=ORDER[oi];
              var b=document.createElement('button');
              b.type='button';b.className='order-card';b.style.setProperty('--pc',c.color);b.style.setProperty('--ps',c.soft);
              b.innerHTML='<span class="mem-icon">'+c.icon+'</span><span class="order-label">'+c.label+'</span><span class="order-num" hidden></span>';
              b._oi=oi;
              b.addEventListener('click',function(){orderPick(b,oi);});
              grid.appendChild(b);
            });
            document.getElementById('ordBack').addEventListener('click',showGameMenu);
            document.getElementById('ordCheck').addEventListener('click',orderCheck);
            document.getElementById('ordReset').addEventListener('click',function(){picked=[];orderRender();});
            orderShowPicked();
          }
          function orderPick(btn,oi){
            if(picked.indexOf(oi)>=0)return;
            if(picked.length>=4)return;
            picked.push(oi);
            btn.querySelector('.order-num').hidden=false;
            btn.querySelector('.order-num').textContent=picked.length;
            orderShowPicked();
            document.getElementById('ordCheck').disabled=(picked.length!==4);
          }
          function orderShowPicked(){
            var el=document.getElementById('ordPicked');
            if(picked.length===0){el.innerHTML='<span class="order-empty">Thứ tự của bạn sẽ hiện ở đây…</span>';return;}
            el.innerHTML=picked.map(function(oi,i){
              var c=ORDER[oi];
              return '<span class="order-chip" style="--pc:'+c.color+';--ps:'+c.soft+'">'+(i+1)+'. '+c.icon+' '+c.label+'</span>';
            }).join('<span class="order-arrow">→</span>');
          }
          async function orderCheck(){
            var correctPos=0;
            picked.forEach(function(oi,i){if(oi===CORRECT[i])correctPos++;});
            var allOk=(correctPos===4);
            var xp=correctPos*2+(allOk?2:0); /* đúng vị trí ×2, đủ 4 đúng +2 thưởng, tối đa 10 XP */
            var fb=document.getElementById('ordFb');
            if(allOk){fb.textContent='Chính xác! Thứ tự đúng là: Chào → Cười → Chủ động → Cảm ơn.';}
            else{fb.textContent='Chưa đúng hết — đúng '+correctPos+'/4 vị trí. Thứ tự đúng là: Chào → Cười → Chủ động → Cảm ơn.';}
            fb.hidden=false;
            var grid=document.getElementById('ordGrid').querySelectorAll('.order-card');
            grid.forEach(function(b){
              b.disabled=true;
              var pos=picked.indexOf(b._oi);
              if(pos>=0&&b._oi===CORRECT[pos])b.classList.add('correct');
              else if(pos>=0)b.classList.add('wrong');
            });
            document.getElementById('ordCheck').disabled=true;
            document.getElementById('ordReset').disabled=true;
            var res=document.createElement('div');
            res.className='badge-win';
            res.innerHTML='<img class="celebrate-fastie" src="assets/fastie-celebrate.webp" alt="Sóc Fastie ăn mừng chiến thắng"><div class="badge-medal">'+(allOk?'🎉':'💪')+'</div><h3>Xếp trình tự 4C</h3><p>Đúng '+correctPos+'/4 vị trí'+(allOk?' — hoàn hảo!':'')+'</p><p class="badge-xp">+'+xp+' XP</p><div style="display:flex;gap:10px;justify-content:center;margin-top:8px;flex-wrap:wrap"><button class="primary" id="ordReplay" type="button">Chơi lại</button><button class="secondary" id="ordMenu" type="button">Chọn game khác</button></div>';
            activityBody.appendChild(res);
            confettiBurst();
            showToast('Hoàn thành Xếp trình tự 4C! +'+xp+' XP');
            if(currentUser&&sb){
              try{
                var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:'mini-game-xep-trinh-tu-4c',score:correctPos,total:4,xp_earned:xp});
                if(r.error)throw r.error;
                refreshMyStats();renderRanking('individual');
              }catch(e){}
            }
            document.getElementById('ordReplay').addEventListener('click',function(){picked=[];orderRender();});
            document.getElementById('ordMenu').addEventListener('click',showGameMenu);
          }
          orderRender();
          }
          showGameMenu();
        }
        var done=document.getElementById('activityDone');if(done)done.addEventListener('click',function(){closeActivity();showToast('Đã hoàn thành hoạt động trong phiên demo')});
      })});

      /* ===== Lộ trình phát triển · 3 ô chọn nội dung học ===== */
      var XP_GATE_MID=60;   /* MỐC ĐỀ XUẤT: mở Phó Quản lý / Kỹ thuật Leader — 60 XP = 6 bài hoàn hảo */
      var XP_GATE_TOP=120;  /* MỐC ĐỀ XUẤT: mở Quản lý chi nhánh / Kỹ thuật Trưởng — 120 XP = 12 bài hoàn hảo */
      var myXp=0,game4cDone=false,devBlock='cuahang';
      var myPerms=null; /* dòng phân quyền của chính mình trong bảng role_permissions (SQL v11) */
      var devScreen='common',devCareerPath=null,devCareerStage=null;
      /* Chỉ có cấu trúc giai đoạn + mô tả khung (theo bản nháp Kem đã duyệt). Ngoại lệ từ 07/12:
         Lộ trình 30 bài kiến thức Laptop là NỘI DUNG của stage 'Kỹ thuật Lv 1' (tt2) trong
         nhóm 'Kỹ thuật Thay thế': Nhóm 1 = 1 deck 6 slide (tổng quan + 5 bài, lướt như mẫu
         deck Lộ trình chung) + quiz 10 câu v2 (Kem duyệt 'Okie nhé'), mở khoá theo tuần
         từ LAPTOP_LAUNCH_DATE; Nhóm 2-6 hiện khoá theo tuần, chưa có ảnh.
         tt1 chỉ mở cho cấp Kỹ thuật Học việc; tt2 mở cho mọi người xem được tab Kỹ thuật TRỪ Học việc.
         Các giai đoạn còn lại chưa có nội dung — hiển thị 'Nội dung đang được chuẩn bị',
         không tự đặt tên bài học. */
      /* Mở khoá Laptop theo tuần (Kem chốt 07/12 09:35 + 09:45): Nhóm N mở khi (hôm nay - ngày launch) >= (N-1)*7 ngày.
         Tính chung cho mọi người từ NGÀY ĐẨY NỘI DUNG NÀY LÊN WEB — đổi LAPTOP_LAUNCH_DATE = ngày đẩy thật
         lúc đẩy (tạm để '2026-12-07'); nhóm sau không cần qua quiz nhóm trước, chỉ cần tới tuần đó.
         Bộ Laptop là NỘI DUNG của stage tt2 'Kỹ thuật Lv 1' (không phải nhóm riêng trong DEV_PATHS). */
      var LAPTOP_LAUNCH_DATE='2026-12-07';
      var LAPTOP_QUIZ_ID='khao-sat-laptop-nhom-1';
      function laptopDaysSinceLaunch(){
        var p=LAPTOP_LAUNCH_DATE.split('-');
        var launch=new Date(+p[0],+p[1]-1,+p[2]);
        var now=new Date();var today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
        return Math.floor((today-launch)/86400000);
      }
      function laptopWeekOpen(week){return laptopDaysSinceLaunch()>=(week-1)*7;}
      function laptopWeekDate(week){
        var p=LAPTOP_LAUNCH_DATE.split('-');
        var d=new Date(+p[0],+p[1]-1,+p[2]+(week-1)*7);
        return ('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+d.getFullYear();
      }
      function laptopCurrentGroup(){var n=1;for(var w=2;w<=LAPTOP_GROUPS.length;w++){if(laptopWeekOpen(w))n=w;}return n;}
      /* Cấp Học việc = position (chuẩn hoá bằng normPosStr) chứa 'hoc viec'.
         Danh bạ 07/12: 62 người kỹ thuật, 13 tên vị trí; chỉ 1 người Học việc ('KT học việc GĐ 2').
         tt1 chỉ mở cho Học việc; tt2 mở cho mọi người xem được tab Kỹ thuật TRỪ Học việc. */
      function isTechApprentice(){
        var p=myProfile&&myProfile.position?String(myProfile.position):'';
        return normPosStr(p).indexOf('hoc viec')>-1;
      }
      /* 6 nhóm Lộ trình 30 bài kiến thức Laptop (tên bài lấy từ ảnh tổng quan).
         Nhóm 1 đã có ảnh (slide 0-4 trong LAPTOP_SLIDES); Nhóm 2-6 chưa có ảnh nên chưa có slide. */
      var LAPTOP_GROUPS=[
        {name:'Nhóm 1 — Kiến thức nền tảng',week:1,lessons:[
          {id:'laptop1',name:'Bài 1 — Tổng quan cấu tạo Laptop',desc:'Khái niệm, cấu tạo cơ bản và thông số kỹ thuật cần biết của Laptop.',lessonId:'laptop-bai-1',slide:0},
          {id:'laptop2',name:'Bài 2 — Phân biệt các dòng Laptop',desc:'Các dòng Laptop phổ biến và cách xác định đúng dòng máy.',lessonId:'laptop-bai-2',slide:1},
          {id:'laptop3',name:'Bài 3 — CPU Laptop',desc:'CPU — bộ xử lý trung tâm: khái niệm, thông số và lỗi thường gặp.',lessonId:'laptop-bai-3',slide:2},
          {id:'laptop4',name:'Bài 4 — GPU onboard và GPU rời',desc:'So sánh GPU onboard và GPU rời, cách xác định và lỗi thường gặp.',lessonId:'laptop-bai-4',slide:3},
          {id:'laptop5',name:'Bài 5 — Mainboard Laptop',desc:'Mainboard — bo mạch chủ: cấu tạo, linh kiện chính và hướng kiểm tra lỗi.',lessonId:'laptop-bai-5',slide:4}
        ]},
        {name:'Nhóm 2 — Ổ cứng & Lưu trữ',week:2,lessons:[
          {id:'laptop6',name:'Bài 6 — HDD Laptop',desc:'Ổ cứng HDD trên Laptop.',lessonId:'laptop-bai-6'},
          {id:'laptop7',name:'Bài 7 — SSD SATA',desc:'Ổ cứng SSD chuẩn SATA.',lessonId:'laptop-bai-7'},
          {id:'laptop8',name:'Bài 8 — SSD M.2 SATA',desc:'Ổ cứng SSD chuẩn M.2 SATA.',lessonId:'laptop-bai-8'},
          {id:'laptop9',name:'Bài 9 — SSD M.2 NVMe',desc:'Ổ cứng SSD chuẩn M.2 NVMe.',lessonId:'laptop-bai-9'},
          {id:'laptop10',name:'Bài 10 — Phân biệt các loại ổ cứng',desc:'Phân biệt HDD, SSD SATA, SSD M.2 SATA và SSD M.2 NVMe.',lessonId:'laptop-bai-10'}
        ]},
        {name:'Nhóm 3 — RAM',week:3,lessons:[
          {id:'laptop11',name:'Bài 11 — RAM Laptop là gì?',desc:'RAM là gì và vai trò của RAM.',lessonId:'laptop-bai-11'},
          {id:'laptop12',name:'Bài 12 — RAM DDR3, DDR4, DDR5',desc:'Các chuẩn RAM DDR3, DDR4, DDR5.',lessonId:'laptop-bai-12'},
          {id:'laptop13',name:'Bài 13 — RAM onboard và RAM rời',desc:'RAM onboard và RAM rời.',lessonId:'laptop-bai-13'},
          {id:'laptop14',name:'Bài 14 — Kiểm tra tương thích nâng cấp RAM',desc:'Kiểm tra tương thích khi nâng cấp RAM.',lessonId:'laptop-bai-14'},
          {id:'laptop15',name:'Bài 15 — Nâng cấp RAM thực tế',desc:'Nâng cấp RAM thực tế.',lessonId:'laptop-bai-15'}
        ]},
        {name:'Nhóm 4 — Màn hình & Hiển thị',week:4,lessons:[
          {id:'laptop16',name:'Bài 16 — Cấu tạo màn hình Laptop',desc:'Cấu tạo màn hình Laptop.',lessonId:'laptop-bai-16'},
          {id:'laptop17',name:'Bài 17 — Tấm nền TN, IPS, OLED',desc:'Tấm nền TN, IPS, OLED.',lessonId:'laptop-bai-17'},
          {id:'laptop18',name:'Bài 18 — Độ phân giải và tần số quét',desc:'Độ phân giải và tần số quét.',lessonId:'laptop-bai-18'},
          {id:'laptop19',name:'Bài 19 — Phân biệt cáp màn hình 30 pin, 40 pin',desc:'Phân biệt cáp màn hình 30 pin và 40 pin.',lessonId:'laptop-bai-19'},
          {id:'laptop20',name:'Bài 20 — Các lỗi màn hình thường gặp',desc:'Các lỗi màn hình thường gặp.',lessonId:'laptop-bai-20'}
        ]},
        {name:'Nhóm 5 — Pin, Nguồn & Linh kiện khác',week:5,lessons:[
          {id:'laptop21',name:'Bài 21 — Cấu tạo pin Laptop',desc:'Cấu tạo pin Laptop.',lessonId:'laptop-bai-21'},
          {id:'laptop22',name:'Bài 22 — Kiểm tra sức khỏe pin',desc:'Kiểm tra sức khỏe pin.',lessonId:'laptop-bai-22'},
          {id:'laptop23',name:'Bài 23 — Adapter và công suất sạc',desc:'Adapter và công suất sạc.',lessonId:'laptop-bai-23'},
          {id:'laptop24',name:'Bài 24 — Sạc USB Type-C',desc:'Sạc USB Type-C.',lessonId:'laptop-bai-24'},
          {id:'laptop25',name:'Bài 25 — Bàn phím, Touchpad, Wi-Fi, Bàn lẻ',desc:'Bàn phím, Touchpad, Wi-Fi, Bàn lẻ.',lessonId:'laptop-bai-25'}
        ]},
        {name:'Nhóm 6 — Tản nhiệt, Chuẩn đoán & Thực hành',week:6,lessons:[
          {id:'laptop26',name:'Bài 26 — Hệ thống tản nhiệt Laptop',desc:'Hệ thống tản nhiệt Laptop.',lessonId:'laptop-bai-26'},
          {id:'laptop27',name:'Bài 27 — Keo tản nhiệt – Thermal Pad',desc:'Keo tản nhiệt – Thermal Pad.',lessonId:'laptop-bai-27'},
          {id:'laptop28',name:'Bài 28 — Phương pháp kiểm tra lỗi Laptop',desc:'Phương pháp kiểm tra lỗi Laptop.',lessonId:'laptop-bai-28'},
          {id:'laptop29',name:'Bài 29 — Các lỗi phần cứng thường gặp',desc:'Các lỗi phần cứng thường gặp.',lessonId:'laptop-bai-29'},
          {id:'laptop30',name:'Bài 30 — Quy trình tư vấn – sửa chữa – nâng cấp',desc:'Quy trình tư vấn – sửa chữa – nâng cấp.',lessonId:'laptop-bai-30'}
        ]}
      ];
      var DEV_PATHS={
        quanly:{title:'Hướng Quản lý chi nhánh',headSub:'Đích đến: Quản lý chi nhánh · Học Phó Quản lý trước, đủ điều kiện mới mở Quản lý',groups:[{name:null,note:null,stages:[
          {id:'ql1',name:'Phó Quản lý chi nhánh',desc:'Giai đoạn đầu của hướng Quản lý — mở khoá khi hoàn thành Lộ trình chung và đạt mốc 60 XP.',xpReq:60,gate:'chung+xp'},
          {id:'ql2',name:'Quản lý chi nhánh',desc:'Giai đoạn đích — mở khoá khi hoàn thành Phó Quản lý và đạt mốc 120 XP.',xpReq:120,gate:'prev+xp'}
        ]}]},
        kythuat:{title:'Hướng Kỹ thuật Trưởng',headSub:'Thang cấp Kỹ thuật Thay thế (Học việc → Trưởng, mỗi cấp cần đủ điểm XP) · Kỹ thuật Phần cứng là nội dung đào tạo chung, không có lộ trình thăng cấp.',groups:[
          {name:'Kỹ thuật Thay thế',note:'Kỹ thuật Học việc chỉ mở cho cấp Học việc; Kỹ thuật Lv 1 (Lộ trình 30 bài kiến thức Laptop) mở cho mọi cấp kỹ thuật trừ Học việc; các cấp sau mở khoá dần — mỗi cấp cần hoàn thành cấp trước và đạt đủ mốc XP.',stages:[
            {id:'tt1',name:'Kỹ thuật Học việc',desc:'Nền tảng nghề thay thế linh kiện cho kỹ thuật viên mới — chỉ mở cho Kỹ thuật Học việc.',xpReq:0,gate:'hocviec'},
            {id:'tt2',name:'Kỹ thuật Lv 1',desc:'Lộ trình 30 bài kiến thức Laptop: 6 nhóm × 5 bài, mở khoá theo tuần — xem hết deck của nhóm rồi làm bài kiểm tra 10 câu.',xpReq:10,gate:'not-hoviec'},
            {id:'tt3',name:'Kỹ thuật Lv 2',desc:'Xử lý các ca thay thế khó hơn và lỗi phát sinh sau thay thế — mở khoá khi hoàn thành Kỹ thuật Lv 1 và đạt mốc 20 XP.',xpReq:20,gate:'prev+xp'},
            {id:'tt4',name:'Kỹ thuật Lv 3',desc:'Ca thay thế phức tạp, phối hợp cùng Tư vấn và Thu ngân khi bàn giao — mở khoá khi hoàn thành Kỹ thuật Lv 2 và đạt mốc 30 XP.',xpReq:30,gate:'prev+xp'},
            {id:'tt5',name:'Kỹ thuật Leader',desc:'Giai đoạn đầu của đích Kỹ thuật Trưởng — mở khoá khi hoàn thành Kỹ thuật Lv 3 và đạt mốc 60 XP.',xpReq:60,gate:'prev+xp'},
            {id:'tt6',name:'Kỹ thuật Trưởng',desc:'Giai đoạn đích — mở khoá khi hoàn thành Kỹ thuật Leader và đạt mốc 120 XP.',xpReq:120,gate:'prev+xp'}
          ]},
          {name:'Kỹ thuật Phần cứng',note:'Nội dung đào tạo chung cho cả Điện thoại và Laptop/PC. Vị trí này đã ở bậc cao nhất nên không có lộ trình thăng cấp thêm.',stages:[
            {id:'pc',name:'Kỹ thuật Phần cứng',desc:'Nội dung đào tạo chung cho kỹ thuật phần cứng — chẩn đoán và xử lý lỗi phần cứng trên cả điện thoại và laptop/PC.',xpReq:0,gate:'none'}
          ]}
        ]}
      };
      /* Lộ trình chung được tính là xong khi xong các Bài ĐÃ CÓ nội dung thật:
         Bài 1 (khảo sát 5/5), Bài 2 (quiz Văn hoá phục vụ 10/10) và Bài 3 (game Vượt ải 4C).
         Bài 4–12 chưa có nội dung nên chưa tính vào điều kiện. */
      function commonProgress(rm){
        rm=rm||primaryRoadmap();
        var L=lessonsFor(rm);
        var done=0;
        for(var i=0;i<L.length;i++){if(commonLessonDone(i,rm))done++;}
        return{done:done,total:L.length}; /* VP 4 chang, Cua hang 5 chang (tu 18/11) */
      }
      function commonDone(rm){var p=commonProgress(rm||primaryRoadmap());return p.done>=p.total}
      function detectBlock(){
        var d=myProfile&&myProfile.department?String(myProfile.department):'';
        return d.indexOf('Chi nhánh')===0?'cuahang':'vanphong';
      }
      /* Khối lộ trình của người đang đăng nhập — quyết định lộ trình nào hiện
         trong tab Lộ trình và 3 ô ở Trang chủ (Kem chốt 04/11):
         kythuat: chỉ lộ trình Kỹ thuật · tuvan: chỉ lộ trình Quản lý/Phó QL
         vanphong: Lộ trình chung + Thông báo/Truyền thông chung
         storeAll: cả 2 lộ trình cửa hàng (QLCN/Phó QL, để hướng dẫn nhân viên)
         all: tất cả (admin, AM — AM vừa giám sát cửa hàng vừa được xem như VP,
         người được cấp quyền học khối khác). */
      function detectUserBlock(){
        if(userRole==='admin'||hasCrossBlock())return 'all';
        var p=myProfile&&myProfile.position?String(myProfile.position):'';
        var pl=normPosStr(p);
        if(pl.indexOf('quan li khu vuc')>-1||/\bam\b/.test(pl))return 'all';
        if(pl.indexOf('quan li chi nhanh')>-1||pl.indexOf('pho quan li')>-1)return 'storeAll';
        if(pl.indexOf('ki thuat')>-1)return 'kythuat';
        if(pl.indexOf('tu van')>-1||pl.indexOf('thu ngan')>-1)return 'tuvan';
        return detectBlock()==='cuahang'?'tuvan':'vanphong';
      }
      function visibleDevPaths(){
        var b=detectUserBlock();
        if(b==='all'||b==='storeAll')return ['quanly','kythuat'];
        if(b==='kythuat')return ['kythuat'];
        if(b==='tuvan')return ['quanly'];
        return [];
      }
      function showDevDoc(){
        /* Kem chốt: Thông báo/Truyền thông chung dành cho toàn thể nhân sự cả hai khối
           (12/10) — trước đây chỉ hiện với Khối Văn phòng + admin/AM nên toàn bộ nhân sự
           cửa hàng không thấy ô này ở Trang chủ (phải bấm chuông mới tới được). Mở cho tất cả. */
        return true;
      }
      function renderDevTabs(){
        var el=document.getElementById('devTabs');
        if(!el)return;
        /* Kem chốt 16/11: tab "Lộ trình chung" → "Lộ trình chung Khối Cửa hàng" + thêm tab Văn phòng.
           Cửa hàng thấy tab Cửa hàng, Văn phòng thấy tab Văn phòng, admin/AM thấy cả 2. */
        var _blk=detectUserBlock();
        var tabs=[];
        if(_blk!=='vanphong')tabs.push({key:'common',label:'Lộ trình chung Khối Cửa hàng'});
        if(_blk==='vanphong'||_blk==='all')tabs.push({key:'common-office',label:'Lộ trình chung Khối Văn phòng'});
        var paths=visibleDevPaths();
        if(paths.indexOf('quanly')>-1)tabs.push({key:'career:quanly',label:'Quản lý & Phó Quản lý'});
        if(paths.indexOf('kythuat')>-1)tabs.push({key:'career:kythuat',label:'Kỹ thuật Trưởng & Leader'});
        if(showDevDoc())tabs.push({key:'doc',label:'Thông báo/Truyền thông chung'});
        el.innerHTML=tabs.map(function(t){
          var active=(t.key==='common'&&devScreen==='common')||(t.key==='common-office'&&devScreen==='common-office')||(t.key.indexOf('career:')===0&&devScreen==='career'&&devCareerPath===t.key.slice(7));
          return '<button type="button" class="dev-tab'+(active?' active':'')+'" data-dev-tab="'+t.key+'" role="tab">'+escapeHtml(t.label)+'</button>';
        }).join('');
      }
      /* Giai đoạn nghề nghiệp CHƯA có bài học thật nên chưa thể 'hoàn thành' — trừ tt2
         (Kỹ thuật Lv 1): xong khi qua quiz Nhóm 1 Laptop >=8/10. Vì vậy mọi cửa 'prev'
         hiện đang khoá. */
      function devStageDone(pathId,gi,si){
        var st=DEV_PATHS[pathId].groups[gi].stages[si];
        if(st.id==='tt2')return lessonPassed(LAPTOP_QUIZ_ID,10); /* tt2 xong = qua quiz Nhóm 1 Laptop >=8/10 (để gate tt3 chạy đúng) */
        if(st.lessonId)return !!laptopViewed[st.lessonId];
        return false;
      }
      function devStageStatus(pathId,gi,si){
        if(devStageDone(pathId,gi,si))return 'pass';
        var st=DEV_PATHS[pathId].groups[gi].stages[si];
        if(st.gate==='hocviec')return isTechApprentice()?'open':'locked-hocviec';
        if(st.gate==='not-hoviec')return isTechApprentice()?'locked-lv1':'open';
        if(st.gate==='chung')return commonDone()?'open':'locked-prev';
        if(st.gate==='chung+xp'){
          if(!commonDone())return 'locked-prev';
          return myXp<st.xpReq?'locked-xp':'open';
        }
        if(st.gate==='prev+xp'){
          if(si>0&&!devStageDone(pathId,gi,si-1))return 'locked-prev';
          return myXp<st.xpReq?'locked-xp':'open';
        }
        if(st.gate==='prev'){
          if(si>0&&!devStageDone(pathId,gi,si-1))return 'locked-prev';
          return 'open';
        }
        if(st.gate==='xp')return myXp<st.xpReq?'locked-xp':'open';
        return 'open';
      }
      function devLockReason(pathId,gi,si){
        var st=DEV_PATHS[pathId].groups[gi].stages[si];
        if(st.gate==='hocviec')return 'Giai đoạn này chỉ mở cho Kỹ thuật Học việc — cấp kỹ thuật của bạn hiện không phải Học việc.';
        if(st.gate==='not-hoviec')return 'Bạn đang ở cấp Kỹ thuật Học việc — lên Kỹ thuật Lv 1 mới mở được Lộ trình 30 bài kiến thức Laptop.';
        if(st.gate==='chung')return 'Giai đoạn này mở khoá sau khi bạn hoàn thành Lộ trình chung — bước đầu tiên của trình tự trước khi vào '+st.name+'.';
        if(st.gate==='chung+xp')return 'Giai đoạn này mở khoá sau khi bạn hoàn thành Lộ trình chung và đạt '+fmt(st.xpReq)+' XP.';
        if(st.gate==='prev+xp'){var pv=DEV_PATHS[pathId].groups[gi].stages[si-1];return 'Giai đoạn này mở khoá sau khi bạn hoàn thành '+(pv?pv.name:'giai đoạn trước')+' và đạt '+fmt(st.xpReq)+' XP.';}
        var pv2=DEV_PATHS[pathId].groups[gi].stages[si-1];
        return 'Giai đoạn này mở khoá sau khi bạn hoàn thành '+(pv2?pv2.name:'giai đoạn trước')+' ở ngay phía trên.';
      }
      function devLockShort(pathId,gi,si){
        var st=DEV_PATHS[pathId].groups[gi].stages[si];
        if(st.gate==='hocviec')return 'chỉ mở cho Học việc';
        if(st.gate==='not-hoviec')return 'cần lên Kỹ thuật Lv 1';
        if(st.gate==='chung'||st.gate==='chung+xp')return 'cần xong Lộ trình chung';
        if(st.xpReq>0)return 'cần '+fmt(st.xpReq)+' XP';
        return 'cần xong giai đoạn trước';
      }
      function devStageSub(pathId,gi,si,sst){
        var st=DEV_PATHS[pathId].groups[gi].stages[si];
        if(sst==='pass')return 'PASS · Đã hoàn thành';
        if(sst==='locked-hocviec')return 'Chỉ mở cho Kỹ thuật Học việc';
        if(sst==='locked-lv1')return 'Cần lên Kỹ thuật Lv 1';
        if(st.id==='tt2'&&sst==='open')return 'Lộ trình 30 bài kiến thức Laptop · Nhóm '+laptopCurrentGroup()+' đang mở';
        if(sst==='locked-xp')return 'Mở khoá ở '+fmt(st.xpReq)+' XP · Bạn đang có '+fmt(myXp)+' XP';
        if(sst==='locked-prev'){
          if(st.gate==='chung'||st.gate==='chung+xp')return 'Cần hoàn thành Lộ trình chung trước';
          return 'Cần hoàn thành giai đoạn trước';
        }
        return 'Đang mở · Nội dung đang chuẩn bị';
      }
      function devStars(filled){
        var h='<span class="dev-stars" aria-hidden="true">';
        for(var i=0;i<3;i++)h+='<svg width="15" height="15" viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" fill="'+(filled?'#ffb020':'#e7dcc8')+'"/></svg>';
        return h+'</span>';
      }
      function devCardHTML(cfg){
        var chips=cfg.chips.map(function(c,i){
          return (i?'<span class="dev-arr">→</span>':'')+'<span class="dev-chip'+(c.lock?' lock':'')+'">'+escapeHtml(c.label)+'</span>';
        }).join('');
        var foot='';
        if(cfg.progressLabel){
          foot+='<span class="dev-prog-label"><span>'+escapeHtml(cfg.progressLabel)+'</span><b>'+escapeHtml(cfg.progressText)+'</b></span><span class="dev-bar'+(cfg.progressPct>=100?' green':'')+'"><i style="width:'+cfg.progressPct+'%"></i></span>';
        }
        foot+='<span class="dev-cta"><span class="dev-status-chip '+cfg.statusClass+'">'+escapeHtml(cfg.statusText)+'</span><span class="dev-arrow"><svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M4 12h15m-6-7l7 7-7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span>';
        return '<button class="dev-card" type="button" data-dev-open="'+cfg.openKey+'"><span class="dev-card-media"><img src="'+cfg.img+'" alt="'+escapeHtml(cfg.imgAlt)+'"><span class="dev-card-tag">'+escapeHtml(cfg.tag)+'</span></span><span class="dev-card-body">'+(cfg.kicker?'<span class="dev-card-kicker">'+escapeHtml(cfg.kicker)+'</span>':'')+'<h3>'+escapeHtml(cfg.title)+'</h3><p class="dev-desc">'+escapeHtml(cfg.desc)+'</p><span class="dev-chips">'+chips+'</span><span class="dev-audience">'+cfg.audience+'</span><span class="dev-foot">'+foot+'</span></span></button>';
      }
      /* ---- Cây Hạt giống trên Trang chủ (03/11) ----
         6 mốc theo màn 'Hạt giống' của ForumFlash, tone FASTCARE. Mốc 01–03 và 06 theo
         logic mở khoá đã chốt; mốc 04 (80 XP) và 05 (100 XP) là SỐ ĐỀ XUẤT, chờ Kem chốt.
         'Kết trái' = đạt cấp cao nhất: hiện đo bằng mốc XP cao nhất (120 XP + xong Lộ trình
         chung), vì hai hướng nghề nghiệp chưa có bài học thật nên chưa tính 'hoàn thành giai đoạn'. */
      var SEED_MID1=80,SEED_MID2=100; /* MỐC ĐỀ XUẤT */
      var SEED_NAMES=['Hạt giống','Nảy mầm','Phát triển thân','Phân cành','Ra lá','Kết trái'];
      function seedStage(){
        if(!commonDone())return 1;
        if(myXp<XP_GATE_MID)return 2;
        if(myXp<SEED_MID1)return 3;
        if(myXp<SEED_MID2)return 4;
        if(myXp<XP_GATE_TOP)return 5;
        return 6;
      }
      function seedArtSVG(stage){
        /* Cây mọc dần theo mốc: hạt → mầm → thân → cành → lá → trái. SVG thuần, không ảnh ngoài. */
        var sun='<circle cx="182" cy="26" r="15" fill="#e5ad32"/><g stroke="#e5ad32" stroke-width="3" stroke-linecap="round"><line x1="182" y1="2" x2="182" y2="8"/><line x1="182" y1="44" x2="182" y2="50"/><line x1="158" y1="26" x2="164" y2="26"/><line x1="200" y1="26" x2="206" y2="26"/></g>';
        var ground='<ellipse cx="100" cy="146" rx="86" ry="12" fill="#f0e3cd"/><ellipse cx="100" cy="143" rx="62" ry="8" fill="#e3d3b3"/>';
        var seed='<ellipse cx="100" cy="140" rx="13" ry="8" fill="#8a5a2b"/><path d="M100 138 Q100 128 106 124" stroke="#176b61" stroke-width="3" fill="none" stroke-linecap="round"/>';
        function leaf(cx,cy,rot,fill){return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="17" ry="8" fill="'+fill+'" transform="rotate('+rot+' '+cx+' '+cy+')"/>';}
        var stem='',leaves='',fruits='';
        if(stage>=2){stem='<path d="M100 142 Q100 118 100 104" stroke="#176b61" stroke-width="4" fill="none" stroke-linecap="round"/>';leaves+=leaf(84,108,-28,'#7fb069')+leaf(116,108,28,'#dce94d');}
        if(stage>=3){stem='<path d="M100 142 Q100 104 100 78" stroke="#176b61" stroke-width="4.5" fill="none" stroke-linecap="round"/>';leaves+=leaf(82,88,-30,'#176b61')+leaf(118,88,30,'#7fb069');}
        if(stage>=4){stem='<path d="M100 142 Q100 96 100 62" stroke="#176b61" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M100 96 Q84 84 74 76" stroke="#176b61" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M100 88 Q116 76 126 68" stroke="#176b61" stroke-width="3.5" fill="none" stroke-linecap="round"/>';leaves+=leaf(70,72,-32,'#dce94d')+leaf(130,64,32,'#176b61');}
        if(stage>=5){leaves+=leaf(78,58,-24,'#7fb069')+leaf(122,58,24,'#dce94d')+leaf(100,46,0,'#176b61');}
        if(stage>=6){fruits='<circle cx="76" cy="76" r="9" fill="#e84924"/><circle cx="124" cy="72" r="9" fill="#e84924"/><circle cx="100" cy="52" r="9" fill="#e84924"/><circle cx="73" cy="73" r="2.5" fill="#ffd9c2"/><circle cx="121" cy="69" r="2.5" fill="#ffd9c2"/><circle cx="97" cy="49" r="2.5" fill="#ffd9c2"/>';}
        return '<svg viewBox="0 0 210 160" role="img" aria-label="Cây Hạt giống đang ở mốc '+SEED_NAMES[stage-1]+'">'+sun+ground+(stage===1?seed:stem+leaves+fruits)+'</svg>';
      }
      function renderSeed(){
        var art=document.getElementById('seedArt');
        if(!art)return;
        var cp=commonProgress(),st=seedStage();
        art.innerHTML=seedArtSVG(st);
        var label=document.getElementById('seedNextLabel'),pctEl=document.getElementById('seedPct'),fill=document.getElementById('seedBarFill');
        var pct=0,text='';
        if(st===1){
          pct=Math.round(cp.done*100/cp.total);
          text=cp.done>0?('Lộ trình chung: '+cp.done+'/'+cp.total+' bài · Còn '+(cp.total-cp.done)+' bài để đạt Nảy mầm'):('Hoàn thành Lộ trình chung để đạt Nảy mầm · '+cp.done+'/'+cp.total+' bài');
        }else if(st<6){
          var cur=st===2?0:(st===3?XP_GATE_MID:(st===4?SEED_MID1:SEED_MID2));
          var nxt=st===2?XP_GATE_MID:(st===3?SEED_MID1:(st===4?SEED_MID2:XP_GATE_TOP));
          pct=Math.round((myXp-cur)*100/(nxt-cur));
          text='Còn '+fmt(nxt-myXp)+' XP để đạt '+SEED_NAMES[st];
        }else{
          pct=100;text='Đã kết trái — bạn đã đạt cấp cao nhất!';
        }
        if(label)label.textContent=text;
        if(pctEl)pctEl.textContent=pct+'%';
        if(fill)fill.style.width=pct+'%';
        var list=document.getElementById('seedStages');
        if(list){
          list.innerHTML=SEED_NAMES.map(function(n,i){
            var cls=i+1<st?'done':(i+1===st?'current':'');
            var mark=i+1<st?'✓':('0'+(i+1));
            return '<li class="'+cls+'"><span class="seed-num">'+mark+'</span><span>'+n+'</span></li>';
          }).join('');
        }
      }
      function renderDevHub(){
        var cardsEl=document.getElementById('devCards');
        devBlock=detectBlock();
        /* Admin thấy giao diện đầy đủ của cả hai khối; người được cấp quyền
           "Học bài khối khác" cũng thấy đủ 3 ô cửa hàng + Thông báo/Truyền thông chung. */
        var adminAll=userRole==='admin';
        var cross=hasCrossBlock();
        var block=detectUserBlock();
        var paths=visibleDevPaths();
        var store=paths.length>0;
        var showDoc=showDevDoc();
        var cpStore=commonProgress('store'),cpOffice=commonProgress('office');
        var di=(typeof DEV_IMGS!=='undefined')?DEV_IMGS:{manager:'',screwdriver:''};
        var intro=document.getElementById('devHubIntro');
        if(intro)intro.textContent=adminAll?
          'Tài khoản Quản trị viên: bạn thấy giao diện đầy đủ của cả hai khối — 3 ô Khối Cửa hàng và Thông báo/Truyền thông chung.':
          store?
          'Lộ trình phát triển của Khối Cửa hàng: mọi nhân viên bắt đầu từ lộ trình chung, tích luỹ XP và thứ hạng để mở khoá hai hướng nghề nghiệp.':
          'Tài khoản của bạn thuộc Khối Văn phòng: bạn học Lộ trình chung và Thông báo/Truyền thông chung. Hai hướng phát triển nghề nghiệp chỉ áp dụng cho Khối Cửa hàng.';
        var strip=document.getElementById('devXpStrip');
        if(strip){
          if(store){
            var gate=myXp<XP_GATE_MID?XP_GATE_MID:XP_GATE_TOP;
            var label=myXp<XP_GATE_MID?'Mốc mở khoá Phó Quản lý / Kỹ thuật Leader: '+fmt(XP_GATE_MID)+' XP':(myXp<XP_GATE_TOP?'Mốc mở khoá Quản lý / Kỹ thuật Trưởng: '+fmt(XP_GATE_TOP)+' XP':'Bạn đã đạt mốc XP cao nhất ('+fmt(XP_GATE_TOP)+' XP)');
            strip.hidden=false;
            strip.innerHTML='<span class="big">Tiến độ của bạn: '+fmt(myXp)+' XP</span><span class="grow"><span class="dev-bar"><i style="width:'+Math.min(100,Math.round(myXp*100/gate))+'%"></i></span></span><span class="note">'+(myXp<gate?'Còn thiếu <b>'+fmt(gate-myXp)+' XP</b> · ':'')+label+'</span>';
          }else{strip.hidden=true;strip.innerHTML='';}
        }
        var note=document.getElementById('devOfficeNote');
        if(note)note.hidden=store;
        var vhStatus=cpStore.done>=cpStore.total?{cls:'done',text:'Đã hoàn thành'}:{cls:'open',text:cpStore.done>0?'Đang học · Vào học tiếp':'Đang mở · Vào học'};
        var gate2=myXp<XP_GATE_MID?XP_GATE_MID:XP_GATE_TOP;
        var cards=[];
        /* Kem chốt 16/11: thứ tự ô hub — Thông báo/Truyền thông chung lên đầu,
           rồi Lộ trình chung Khối Văn phòng, Lộ trình chung Khối Cửa hàng,
           Lộ trình Kỹ thuật, cuối cùng Lộ trình Quản lý. Hiển thị theo khối
           như cũ (cùng logic tab ở renderDevTabs); nhãn Ô 2/Ô 3 của 2 ô nghề
           nghiệp đổi theo thứ tự mới. */
        if(showDoc){
          cards.push(devCardHTML({
            openKey:'doc',img:'assets/fastie-celebrate.webp',imgAlt:'Sóc Fastie chính thức của FASTCARE — cầm loa thông báo',
            tag:'Toàn thể nhân sự',kicker:'',title:'Thông báo/Truyền thông chung',
            desc:'Các bài học và bài test ngắn theo từng đợt truyền thông của Ban Lãnh đạo, dành cho toàn thể nhân sự cả hai khối — cũng là công cụ đo hiệu quả truyền thông nội bộ.',
            chips:[{label:'Bài test theo đợt truyền thông'},{label:'Khảo sát'},{label:'Clip bài học'}],
            audience:'Dành cho <b>toàn thể nhân sự</b>',
            progressLabel:'',progressText:'',progressPct:0,
            statusClass:'open',statusText:'Đang mở · Vào học'
          }));
        }
        if(block==='vanphong'||block==='all'){
        var offStatus=cpOffice.done>=cpOffice.total?{cls:'done',text:'Đã hoàn thành'}:{cls:'open',text:cpOffice.done>0?'Đang học · Vào học tiếp':'Đang mở · Vào học'};
        cards.push(devCardHTML({
          openKey:'common-office',img:'assets/fastie-hero.webp',imgAlt:'Sóc Fastie chính thức của FASTCARE — đeo kính, mặc đồng phục FASTCARE và học cùng sách',
          tag:'Ô 1 · Khối Văn phòng',kicker:'',title:'Lộ trình chung Khối Văn phòng',
          desc:'Lộ trình chung dành cho Khối Văn phòng: chào mừng, quy định – nội quy, phúc lợi Công đoàn, văn hoá 4C nội bộ và 12 Không — xem xong deck là hoàn thành từng chặng.',
          chips:[{label:'Chào mừng'},{label:'Nội quy'},{label:'Phúc lợi'},{label:'Văn hoá 4C'},{label:'12 Không'}],
          audience:'Dành cho <b>nhân sự Khối Văn phòng</b>',
          progressLabel:'Tiến độ lộ trình chung',progressText:cpOffice.done+'/'+cpOffice.total+' bài',progressPct:Math.round(cpOffice.done*100/cpOffice.total),
          statusClass:offStatus.cls,statusText:offStatus.text
        }));
        }
        if(block!=='vanphong'){
        cards.push(devCardHTML({
          openKey:'common',img:'assets/fastie-wave.webp',imgAlt:'Sóc Fastie chính thức của FASTCARE — mặc áo cam FASTCARE, nhảy mừng giơ nắm tay',
          tag:'Ô 1 · Khối Cửa hàng',kicker:'',title:'Lộ trình chung Khối Cửa hàng',
          desc:'Khám phá lịch sử hình thành, văn hoá và môi trường làm việc, nội quy – quy định, chính sách phúc lợi và những điều cần biết để trở thành một thành viên FASTCARE',
          chips:[{label:'Hội nhập'},{label:'Nội quy'},{label:'Phúc lợi'},{label:'Văn hoá phục vụ'},{label:'Game 4C'}],
          audience:'Dành cho <b>nhân sự Khối Cửa hàng</b>',
          progressLabel:'Tiến độ lộ trình chung',progressText:cpStore.done+'/'+cpStore.total+' bài',progressPct:Math.round(cpStore.done*100/cpStore.total),
          statusClass:vhStatus.cls,statusText:vhStatus.text
        }));
        }
        if(paths.indexOf('kythuat')>-1){
          var ktStatus;
          if(!commonDone())ktStatus={cls:'lock',text:'Khoá · Cần hoàn thành Lộ trình chung'};
          else if(myXp<XP_GATE_MID)ktStatus={cls:'lock',text:'Leader khoá · Cần '+fmt(XP_GATE_MID)+' XP'};
          else if(myXp<XP_GATE_TOP)ktStatus={cls:'open',text:'Đang mở · Trưởng khoá tới '+fmt(XP_GATE_TOP)+' XP'};
          else ktStatus={cls:'open',text:'Đang mở tới Kỹ thuật Trưởng'};
          cards.push(devCardHTML({
            openKey:'career:kythuat',img:di.screwdriver,imgAlt:'Sóc Fastie chính thức của FASTCARE — cầm tua vít xanh, đang sửa điện thoại tại bàn kỹ thuật',
            tag:'Ô 2 · Hướng nghề nghiệp',kicker:'Lộ trình "nảy mầm"',title:'Kỹ thuật Trưởng & Kỹ thuật Leader',
            desc:'Không ngừng học hỏi, rèn luyện và nâng cao tay nghề; tích luỹ kinh nghiệm thực tế để nâng cao năng lực chuyên môn và chinh phục những cấp bậc Kỹ thuật cao hơn tại FASTCARE.',
            chips:[{label:'Thay thế: Học việc → Trưởng'},{label:'Kỹ thuật Phần cứng'},{label:'Kiến thức Laptop: Bài 1–5'}],
            audience:'Thường tuyển nội bộ từ <b>nhân sự Kỹ thuật</b>',
            progressLabel:'XP của bạn so với mốc '+fmt(gate2),progressText:fmt(myXp)+'/'+fmt(gate2)+' XP',
            progressPct:Math.min(100,Math.round(myXp*100/gate2)),
            statusClass:ktStatus.cls,statusText:ktStatus.text
          }));
        }
        if(paths.indexOf('quanly')>-1){
          var qlStatus;
          if(!commonDone())qlStatus={cls:'lock',text:'Khoá · Cần hoàn thành Lộ trình chung'};
          else if(myXp<XP_GATE_MID)qlStatus={cls:'lock',text:'Khoá · Cần '+fmt(XP_GATE_MID)+' XP để mở Phó Quản lý'};
          else if(myXp<XP_GATE_TOP)qlStatus={cls:'open',text:'Phó Quản lý đang mở · Quản lý khoá tới '+fmt(XP_GATE_TOP)+' XP'};
          else qlStatus={cls:'open',text:'Đang mở cả 2 giai đoạn'};
          cards.push(devCardHTML({
            openKey:'career:quanly',img:di.manager,imgAlt:'Sóc Fastie chính thức của FASTCARE — đeo kính, giơ tay thumbs-up',
            tag:'Ô 3 · Hướng nghề nghiệp',kicker:'Lộ trình "nảy mầm"',title:'Quản lý & Phó Quản lý',
            desc:'Mỗi nỗ lực là một bước tiến! Hãy chủ động học hỏi, rèn luyện và tích luỹ đủ điểm số, kinh nghiệm để sẵn sàng chinh phục vị trí Phó Quản lý, Quản lý chi nhánh',
            chips:[{label:'Lộ trình chung'},{label:'Phó Quản lý · '+fmt(XP_GATE_MID)+' XP',lock:!commonDone()||myXp<XP_GATE_MID},{label:'Quản lý · '+fmt(XP_GATE_TOP)+' XP',lock:myXp<XP_GATE_TOP}],
            audience:'Thường tuyển nội bộ từ <b>Tư vấn / Thu ngân</b>',
            progressLabel:myXp<XP_GATE_TOP?'XP của bạn so với mốc '+fmt(gate2):'Tiến độ hướng Quản lý',
            progressText:myXp<XP_GATE_TOP?fmt(myXp)+'/'+fmt(gate2)+' XP':'Đang mở cả 2 giai đoạn',
            progressPct:myXp<XP_GATE_TOP?Math.min(100,Math.round(myXp*100/gate2)):100,
            statusClass:qlStatus.cls,statusText:qlStatus.text
          }));
        }
        if(cardsEl)cardsEl.innerHTML=cards.join('');
        /* Trang chủ dùng chung 3 ô này (03/11): render cùng nội dung vào #homeDevCards. */
        var homeEl=document.getElementById('homeDevCards');
        if(homeEl)homeEl.innerHTML=cards.join('');
        var homeSub=document.getElementById('homeDevSub');
        if(homeSub)homeSub.textContent=adminAll?
          'Tài khoản Quản trị viên: bạn thấy đủ 2 lộ trình chung (Cửa hàng + Văn phòng), 2 hướng nghề nghiệp và Thông báo/Truyền thông chung.':
          block==='kythuat'?
          'Bắt đầu từ Lộ trình chung Khối Cửa hàng, rồi mở khoá các cấp bậc Kỹ thuật khi đủ điểm và thứ hạng.':
          block==='tuvan'?
          'Bắt đầu từ Lộ trình chung Khối Cửa hàng, rồi mở khoá Phó Quản lý và Quản lý chi nhánh khi đủ điểm và thứ hạng.':
          store?
          'Ba hướng học: bắt đầu từ Lộ trình chung Khối Cửa hàng, rồi mở khoá Quản lý hoặc Kỹ thuật khi đủ điểm và thứ hạng.':
          'Tài khoản của bạn thuộc Khối Văn phòng: bạn học Lộ trình chung Khối Văn phòng và Thông báo/Truyền thông chung — hai hướng nghề nghiệp chỉ áp dụng cho Khối Cửa hàng.';
        var homeNote=document.getElementById('homeOfficeNote');
        if(homeNote)homeNote.hidden=store;
        /* Màn hình mặc định theo khối (Kem chốt 16/11): Văn phòng mở tab Văn phòng,
           Cửa hàng mở tab Cửa hàng; admin/AM giữ nguyên lựa chọn của mình. */
        if(devScreen==='common'&&block==='vanphong')devScreen='common-office';
        if(devScreen==='common-office'&&block!=='vanphong'&&block!=='all')devScreen='common';
        var _dc=document.getElementById('devCommon'),_dco=document.getElementById('devCommonOffice');
        if(_dc)_dc.hidden=devScreen!=='common';
        if(_dco)_dco.hidden=devScreen!=='common-office';
        if(devScreen==='common')renderCommonLessons('store');
        if(devScreen==='common-office')renderCommonLessons('office');
        renderDevTabs();
        renderSeed();
      }
      function findDevStage(pathId,stageId){
        var path=DEV_PATHS[pathId];
        for(var gi=0;gi<path.groups.length;gi++)for(var si=0;si<path.groups[gi].stages.length;si++)
          if(path.groups[gi].stages[si].id===stageId)return{path:path,gi:gi,si:si,stage:path.groups[gi].stages[si]};
        return null;
      }
      /* Mở infographic 1 bài Laptop trong deck chung (07/12): 1 slide, xem xong bấm
         "Đã xem xong" thì markViewed ghi lesson_progress (0 XP) như chặng xem deck của VP. */
      /* Deck của 1 nhóm Laptop — MỘT deck lướt như mẫu deck Lộ trình chung (chấm tròn +
         lướt trái/phải + nút 'Đã xem xong'): Nhóm 1 = slide đầu là ảnh tổng quan rồi 5 bài
         (6 slide); nhóm sau khi có ảnh cũng là 1 deck như vậy (chỉ 5 bài của nhóm, không
         lặp lại ảnh tổng quan). Tiến trình xem ghi bằng deckSeen (hook của gen-deck, như
         mọi deck Lộ trình chung): mỗi slide đã lướt ghi 1 slot vào fc-seen của quiz nhóm;
         xem hết deck thì mở quiz (lần đầu) và mở khoá làm lại (sau khi rớt). */
      function laptopGroupDeckSlides(g){
        var slides=[],alts=[];
        if(g.week===1&&typeof LAPTOP_OVERVIEW!=='undefined'){slides.push(LAPTOP_OVERVIEW);alts.push('Lộ trình 30 bài kiến thức Laptop — Tổng quan');}
        g.lessons.forEach(function(L){if(L.slide!==undefined){slides.push(LAPTOP_SLIDES[L.slide]);alts.push(L.name);}});
        return{slides:slides,alts:alts};
      }
      /* Quiz Nhóm 1 Laptop nằm TRONG overlay deck (mẫu Chặng 3, từ 07/12 11:10 — Kem chê
         khung tt2 rối mắt khi quiz hiện sẵn dưới thẻ deck): mở deck thì chèn quiz (hoặc
         thông báo khoá nếu chưa xem hết deck) vào #laptopQuizSlot dưới deck; đóng overlay
         thì gỡ (closeGenDeck). Chỉ hiện quiz khi xem HẾT deck (admin miễn). */
      function renderLaptopQuizInOverlay(){
        var slot=document.getElementById('laptopQuizSlot');if(!slot)return;
        var lid=genDeckCfg&&genDeckCfg.lessonId;
        if(!lid||lid.indexOf('laptop-nhom-')!==0){slot.innerHTML='';return;}
        if(laptopQuizOpen()){slot.innerHTML=laptopQuizHTML();wireLaptopQuiz();}
        else{var total=(genDeckCfg.slides||[]).length||6;slot.innerHTML='<div class="dev-lock-notice"><span>🔒</span><span><b>Xem hết deck để mở bài kiểm tra</b> — bạn đã xem '+laptopSeenCount()+'/'+total+' slide.</span></div>';}
      }
      /* Nút "Làm bài kiểm tra →" của deck Laptop: ghi nhận đã xem deck rồi cuộn xuống quiz
         (hoặc tới thông báo khoá nếu chưa xem hết) trong cùng overlay — như mẫu Chặng 3. */
      async function laptopDeckDone(){
        if(!genDeckCfg)return;
        var ok=await markViewed(genDeckCfg.lessonId);
        renderLaptopQuizInOverlay();
        var q=document.getElementById('laptopQuiz');
        if(q)scrollQuizIntoView(q);
        else{var s=document.getElementById('laptopQuizSlot');if(s)scrollQuizIntoView(s);}
        if(ok)refreshMyStats();
      }
      function openLaptopGroupDeck(g){
        if(typeof LAPTOP_SLIDES==='undefined')return;
        var d=laptopGroupDeckSlides(g);
        if(!d.slides.length)return;
        openGenDeck({title:'Kiến thức Laptop · '+g.name,slides:d.slides,alts:d.alts,note:'Xem hết '+d.slides.length+' slide của '+g.name+' nhé.',lessonId:'laptop-nhom-'+g.week});
      }
      /* Bộ 10 câu quiz Nhóm 1 Laptop — BẢN v3 (Kem sửa nội dung 13:10 ngày 07/12):
         10 câu bám sát 5 bài; 6 câu lý thuyết (Câu 1-6) + 4 câu thực tiễn tình huống (Câu 7-10).
         Phân bổ: Bài 1: 2 lý thuyết · Bài 2: 2 lý thuyết + 1 thực tiễn · Bài 3: 1 lý thuyết ·
         Bài 4: 1 lý thuyết + 1 thực tiễn · Bài 5: 2 thực tiễn. Key: 1B-2C-3A-4D-5A-6D-7C-8C-9A-10D.
         XP = điểm cao nhất, tối đa 10 XP (theo quy tắc 8/10). */
      var LAPTOP_QUIZ=[
        {q:'1. RAM trong laptop có chức năng gì?',o:['A. Lưu trữ dữ liệu lâu dài thay cho ổ cứng','B. Bộ nhớ tạm, hỗ trợ đa nhiệm, tăng tốc độ xử lý','C. Hiển thị hình ảnh lên màn hình','D. Cung cấp nguồn cho toàn bộ máy'],a:1},
        {q:'2. Khi nâng cấp ổ cứng cho laptop, KTV cần xác định điều gì trước khi chọn ổ mới?',o:['A. Màu sắc và thương hiệu của ổ cứng','B. Độ phân giải màn hình của máy','C. Chuẩn ổ máy hỗ trợ: 2.5 inch, M.2 SATA hay M.2 NVMe','D. Dung lượng pin của máy'],a:2},
        {q:'3. Dòng laptop Gaming khác dòng laptop Văn phòng ở những điểm nào?',o:['A. Cấu hình cao, tản nhiệt lớn, xử lý đồ hoạ mạnh, nhiều cổng kết nối','B. Thiết kế mỏng nhẹ, tiết kiệm pin, dễ mang theo','C. Chỉ dùng để học tập và làm văn bản','D. Không có quạt tản nhiệt, chạy hoàn toàn im lặng'],a:0},
        {q:'4. Muốn xác định đúng dòng máy và cấu hình của một laptop, KTV nên kiểm tra ở đâu?',o:['A. Chỉ cần nhìn màu vỏ máy là biết','B. Chỉ cần hỏi khách dùng máy để làm gì','C. Đo kích thước màn hình là đủ','D. Xem Model (Series) dưới đáy máy hoặc trong BIOS/System, tra cứu trên website hãng'],a:3},
        {q:'5. Cách nhận biết thông số của CPU là?',o:['A. Xem trong Windows: Task Manager','B. Xem dung lượng ổ cứng còn trống trong This PC','C. Xem độ phân giải màn hình trong Settings → Display','D. Mở nắp máy ra, đọc thông số in trên mặt chip CPU'],a:0},
        {q:'6. GPU onboard (đồ hoạ tích hợp) khác GPU rời (đồ hoạ độc lập) ở điểm nào?',o:['A. GPU là chip đồ hoạ riêng','B. GPU onboard chỉ có trên laptop gaming','C. GPU rời không cần tản nhiệt','D. GPU onboard tích hợp trong CPU, dùng chung RAM hệ thống; GPU rời là chip riêng với VRAM riêng, hiệu năng mạnh hơn'],a:3},
        {q:'7. Khách mang máy tới chọn dịch vụ vệ sinh tra keo tản nhiệt. Để xác định được dòng máy đó là máy Gaming hay máy dành cho Văn phòng - Kỹ thuật viên cần dựa vào đâu để xác định?',o:['A. Dựa vào ổ RAM của máy','B. Dựa vào số quạt trên máy đó','C. Model máy - thông tin cấu hình','D. Cả B và C đúng'],a:2},
        {q:'8. Khách dùng laptop văn phòng (chỉ có GPU onboard) để chơi game nặng và dựng video 4K, máy giật lag liên tục. Anh A nên tư vấn thế nào?',o:['A. Bảo khách cài thêm RAM là chơi game nặng được','B. Bảo khách tắt hết ứng dụng rồi chơi tiếp','C. GPU onboard chỉ đáp ứng tác vụ thông thường; muốn chơi game/dựng phim nặng cần máy có GPU rời','D. Thay màn hình độ phân giải cao hơn'],a:2},
        {q:'9. Laptop của khách không lên nguồn. Anh A đo nguồn vào và thấy adapter vẫn ra đủ 19V. Bước kiểm tra tiếp theo theo quy trình là gì?',o:['A. Test pin mới','B. Cài lại Windows','C. Thay màn hình mới','D. Gửi cho bộ phận Kỹ thuật Phần cứng kiểm tra'],a:0},
        {q:'10. Chị B nhận một ca lỗi mainboard phức tạp: máy nóng, tự tắt, đã kiểm tra nguồn và RAM đều bình thường. Theo phạm vi xử lý theo level, chị nên làm gì?',o:['A. Tháo hết linh kiện ra vệ sinh lại rồi lắp vào','B. Thay mainboard mới luôn không cần chẩn đoán thêm','C. Bảo khách mang máy về dùng tiếp','D. Chuyển ca cho KTV level phù hợp; không tự sửa lỗi phức tạp (chạm sâu, thay BGA) khi chưa đủ chuyên môn'],a:3}
      ];
      function laptopSeenCount(){var raw=lsGet('fc-seen:'+LAPTOP_QUIZ_ID),seen={};try{seen=JSON.parse(raw||'{}')}catch(e){seen={}}return Object.keys(seen).length;}
      /* Quiz mở sau khi xem HẾT deck 6 slide (fc-deckdone của quiz nhóm — cùng cơ chế
         deckSeen như mọi deck Lộ trình chung; admin được làm thử không cần xem). */
      function laptopQuizOpen(){return userRole==='admin'||!!lsGet('fc-deckdone:'+LAPTOP_QUIZ_ID);}
      function laptopGroupDeckCardHTML(g){
        var d=laptopGroupDeckSlides(g);
        var done=!!lsGet('fc-deckdone:'+LAPTOP_QUIZ_ID);
        var st=done?'<span style="color:var(--teal)">✓ Đã xem hết deck</span>':'<span style="color:var(--brand-strong)">Vào học →</span>';
        var label=g.week===1?'6 slide: Tổng quan + 5 bài':d.slides.length+' slide';
        return '<div style="display:grid;gap:10px;margin:0 0 22px"><button type="button" data-laptop-deck="'+g.week+'" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fffefb;border:1.5px solid '+(done?'#f6d9bc':'var(--line)')+';border-radius:14px;padding:12px 14px;cursor:pointer;font:inherit;color:inherit"><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">'+escapeHtml(g.name)+'</b><span style="display:block;font-size:13px;color:var(--muted)">'+escapeHtml(label)+'</span></span><span style="flex:none;font-size:13px;font-weight:700">'+st+'</span></button></div>';
      }
      function laptopGroupSectionHTML(g){
        var wk=g.week;
        var names=g.lessons.map(function(L){return escapeHtml(L.name);}).join(' · ');
        if(!laptopWeekOpen(wk))return '<div style="background:#fffefb;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 10px"><b style="font-size:15px">'+escapeHtml(g.name)+'</b> — <span style="color:var(--muted);font-weight:700">Mở tuần '+wk+' ('+laptopWeekDate(wk)+')</span><span style="display:block;font-size:13px;color:var(--muted);margin-top:4px">'+names+'</span></div>';
        var hasContent=g.lessons.some(function(L){return L.slide!==undefined;});
        if(!hasContent)return '<div style="background:#fffefb;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 10px"><b style="font-size:15px">'+escapeHtml(g.name)+'</b> — <span style="color:var(--teal);font-weight:700">Đang mở</span><span style="display:block;font-size:13px;color:var(--muted);margin-top:4px">'+names+'</span><span style="display:block;font-size:13px;font-weight:700;color:var(--muted);margin-top:4px">Nội dung đang được chuẩn bị</span></div>';
        var d=laptopGroupDeckSlides(g);
        var seen=laptopSeenCount();
        var h='<div style="margin:0 0 22px"><h3 style="font-size:17px;margin:0 0 4px">'+escapeHtml(g.name)+'</h3><p style="color:var(--muted);font-size:14px;line-height:1.6;margin:0 0 14px">1 deck '+d.slides.length+' slide'+(g.week===1?': Tổng quan + 5 bài':'')+'. Xem hết deck để mở bài kiểm tra (đã xem '+seen+'/'+d.slides.length+' slide).</p>'+laptopGroupDeckCardHTML(g)+'</div>';
        /* Quiz KHÔNG render ở khung nữa (từ 07/12 11:10): quiz nằm trong overlay deck, dưới slide. */
        return h;
      }
      function laptopFrameHTML(){
        var h=LAPTOP_GROUPS.map(function(g){return laptopGroupSectionHTML(g);}).join('');
        return h+'<p style="color:var(--muted);font-size:13px;line-height:1.6">Mỗi tuần mở 1 nhóm (5 bài) — nhóm sau không cần qua bài kiểm tra nhóm trước, chỉ cần tới tuần đó là mở.</p>';
      }
      function laptopQuizHTML(){
        var best=bestScoreFor(LAPTOP_QUIZ_ID);
        var passed=best>=passScoreFor(10);
        var locked=isQuizLocked(LAPTOP_QUIZ_ID);
        var h='<section class="quiz" id="laptopQuiz" aria-label="Bài kiểm tra Nhóm 1 Laptop"><h3>Bài kiểm tra · Nhóm 1 — Kiến thức nền tảng Laptop (10 câu)</h3>';
        h+='<p style="color:var(--muted);font-size:14px;line-height:1.6;margin:0 0 18px">6 câu lý thuyết + 4 câu thực tiễn — bám sát 5 bài Nhóm 1. Đạt từ 8/10 mới tính hoàn thành nhóm, XP = điểm cao nhất (tối đa 10 XP).</p>';
        if(passed)h+='<p style="background:var(--teal-soft);border:1px solid var(--teal);border-radius:12px;padding:12px 14px;font-weight:700">✓ Bạn đã đạt '+best+'/10 — đã hoàn thành Nhóm 1 · +'+best+' XP</p>';
        else if(locked)h+='<p style="background:#fff4e5;border:1px solid #f6d9bc;border-radius:12px;padding:12px 14px;font-weight:700">Bạn đã sai vượt quá số câu cho phép — xem lại hết deck rồi làm lại nhé.</p>';
        else if(hasAttemptFor(LAPTOP_QUIZ_ID))h+='<p style="background:#fff4e5;border:1px solid #f6d9bc;border-radius:12px;padding:12px 14px;font-weight:700">Chưa đạt · cao nhất '+best+'/10 — xem lại hết deck rồi làm lại nhé.</p>';
        h+=LAPTOP_QUIZ.map(function(item,i){
          return '<div class="sq-laptop-question" data-answer="'+item.a+'"><p>'+escapeHtml(item.q)+'</p><div class="sq-laptop-options">'+item.o.map(function(t){return '<button class="sq-laptop-option">'+escapeHtml(t)+'</button>';}).join('')+'</div></div>';
        }).join('');
        h+='<p id="laptopQuizProgress" style="color:var(--muted);font-size:13px;font-weight:700;margin:0 0 12px">Đã trả lời 0/10 câu</p><div class="quiz-footer"><div class="quiz-result" id="laptopQuizResult"></div><button class="primary" id="submitLaptopQuiz">Nộp bài</button></div><div class="success-card" id="laptopQuizSuccess" role="status"><img src="assets/fastie-celebrate.webp" alt="Sóc Fastie nhảy lên ăn mừng khi bạn hoàn thành bài tập"><div><h3 id="laptopQuizSuccessTitle">Chúc mừng bạn đã hoàn thành bài tập!</h3><p id="laptopQuizSuccessText"></p></div></div>';
        h+='</section>';
        return h;
      }
      function laptopQuizProgress(){var qs=document.querySelectorAll('.sq-laptop-question');var n=0;qs.forEach(function(q){if(q.querySelector('.sq-laptop-option.selected'))n++});var p=document.getElementById('laptopQuizProgress');if(p)p.textContent=n>=qs.length?'Đã trả lời đủ '+qs.length+' câu — bấm Nộp bài nhé!':'Đã trả lời '+n+'/'+qs.length+' câu';}
      function wireLaptopQuiz(){
        var box=document.getElementById('laptopQuiz');if(!box)return;
        document.querySelectorAll('.sq-laptop-question').forEach(function(q){q.querySelectorAll('.sq-laptop-option').forEach(function(opt,idx){opt.addEventListener('click',function(){
          if(isQuizLocked(LAPTOP_QUIZ_ID)){showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
          q.querySelectorAll('.sq-laptop-option').forEach(function(o){o.classList.remove('selected','correct','wrong')});
          opt.classList.add('selected');q.dataset.selected=idx;
          var _r=document.getElementById('laptopQuizResult');if(_r)_r.textContent='';
          laptopQuizProgress();
          quizAbortCheck(LAPTOP_QUIZ_ID,'.sq-laptop-question','.sq-laptop-option',10,'laptop');
        })})});
        var _sb=document.getElementById('submitLaptopQuiz');if(_sb)_sb.addEventListener('click',submitLaptopQuiz);
        syncQuizButton(LAPTOP_QUIZ_ID,'submitLaptopQuiz');
      }
      async function submitLaptopQuiz(){
        var _db=document.getElementById('submitLaptopQuiz');if(!_db)return;
        if(_db.dataset.done==='1')return; /* đã đạt — không nộp lại */
        if(isQuizLocked(LAPTOP_QUIZ_ID)){scrollToDeck('laptop');showToast('Bạn đã sai vượt quá số câu cho phép, bạn cần xem lại hết bài học trước khi làm lại');return;}
        var qs=document.querySelectorAll('.sq-laptop-question');var answered=0,score=0;
        qs.forEach(function(q){
          var opts=q.querySelectorAll('.sq-laptop-option');
          var sel=q.querySelector('.sq-laptop-option.selected');
          var selected=sel!==null?Array.prototype.indexOf.call(opts,sel):(q.dataset.selected!==undefined?Number(q.dataset.selected):undefined);
          if(selected!==undefined){answered++}
          opts.forEach(function(o,i){o.classList.remove('correct','wrong');if(i===Number(q.dataset.answer))o.classList.add('correct');if(selected!==undefined&&i===selected&&i!==Number(q.dataset.answer))o.classList.add('wrong')});
          if(selected===Number(q.dataset.answer))score++;
        });
        var result=document.getElementById('laptopQuizResult');
        if(answered<qs.length){if(result)result.textContent='Hãy trả lời đủ '+qs.length+' câu.';laptopQuizProgress();return}
        _db.disabled=true;
        if(result)result.textContent='Kết quả: '+score+'/'+qs.length+' câu đúng';
        var _d=xpDeltaFor(LAPTOP_QUIZ_ID,score);
        var suc=document.getElementById('laptopQuizSuccess');
        if(suc){
          var st=document.getElementById('laptopQuizSuccessTitle');if(st)st.textContent=score>=passScoreFor(qs.length)?'Chúc mừng bạn đã hoàn thành bài tập!':'Chưa đạt 8/10 — cần học lại';
          var sx=document.getElementById('laptopQuizSuccessText');if(sx)sx.textContent='Số điểm của bạn là '+score+'/10'+(score>=passScoreFor(qs.length)?' · +'+_d+' XP — Nhóm 1 đã hoàn thành!':' · Chưa đạt 8/10 — hãy xem lại hết deck rồi làm lại nhé.');
          suc.classList.remove('show');void suc.offsetWidth;suc.classList.add('show');
        }
        if(currentUser){try{var r=await sb.from('quiz_attempts').insert({user_id:currentUser.id,lesson_id:LAPTOP_QUIZ_ID,score:score,total:qs.length,xp_earned:_d,answers:{set:'sqlaptop',picks:quizPicksFrom(qs)}});if(r.error)throw r.error}catch(e){dbErrorToast()}}
        if(score<passScoreFor(qs.length))setReviewLock(LAPTOP_QUIZ_ID); /* rớt: khoá trước khi refresh để nút hiện đúng 'Xem lại bài học' */
        await refreshMyStats();
        if(score>=passScoreFor(qs.length)){showToast('Xuất sắc! Đã cộng '+_d+' XP và hoàn thành Nhóm 1');}
        else{showToast('Chưa đạt 8/10 — hãy xem lại hết deck rồi làm lại nhé');}
      }
      function firstDevStage(pathId){
        var path=DEV_PATHS[pathId];
        for(var gi=0;gi<path.groups.length;gi++)for(var si=0;si<path.groups[gi].stages.length;si++)
          if(devStageStatus(pathId,gi,si)==='open')return{path:path,gi:gi,si:si,stage:path.groups[gi].stages[si]};
        return{path:path,gi:0,si:0,stage:path.groups[0].stages[0]};
      }
      function showDevScreen(name,pathId,stageId){
        devScreen=name;
        var hub=document.getElementById('devHub'),common=document.getElementById('devCommon'),commonOff=document.getElementById('devCommonOffice'),career=document.getElementById('devCareer');
        if(hub)hub.hidden=name!=='hub';
        if(common)common.hidden=name!=='common';
        if(commonOff)commonOff.hidden=name!=='common-office';
        if(career)career.hidden=name!=='career';
        if(name==='hub')renderDevHub();
        if(name==='common')renderCommonLessons('store');
        if(name==='common-office')renderCommonLessons('office');
        if(name==='career'&&pathId){devCareerPath=pathId;devCareerStage=stageId||null;renderDevCareer();}
        renderDevTabs();
        window.scrollTo({top:0,behavior:'smooth'});
      }
      function renderDevCareer(){
        var body=document.getElementById('devCareerBody');
        if(!body||!devCareerPath)return;
        var pathId=devCareerPath,path=DEV_PATHS[pathId];
        var found=findDevStage(pathId,devCareerStage)||firstDevStage(pathId);
        devCareerStage=found.stage.id;
        var st=devStageStatus(pathId,found.gi,found.si);
        var stage=found.stage;
        var side=path.groups.map(function(g,gi){
          var h='';
          if(g.name)h+='<div class="dev-group-label">'+escapeHtml(g.name)+'</div>';
          if(g.note)h+='<p class="dev-group-note">'+escapeHtml(g.note)+'</p>';
          h+=g.stages.map(function(s,si){
            var sst=devStageStatus(pathId,gi,si);
            var badge=sst==='pass'?'✓':(si+1<10?'0'+(si+1):String(si+1));
            var chip=sst==='pass'?'<span class="dev-mini-chip pass">PASS</span>':sst==='open'?'<span class="dev-mini-chip open">ĐANG MỞ</span>':'<span class="dev-mini-chip">🔒 KHÓA</span>';
            return '<button class="dev-stage-item st-'+(sst==='pass'?'pass':sst==='open'?'open':'locked')+(s.id===devCareerStage?' selected':'')+(sst.indexOf('locked')===0?' is-locked':'')+'" type="button" data-dev-stage="'+s.id+'"><span class="dev-stage-badge">'+badge+'</span><span class="dev-stage-info"><b>'+escapeHtml(s.name)+'</b><span>'+devStageSub(pathId,gi,si,sst)+'</span></span>'+chip+'</button>';
          }).join('');
          return h;
        }).join('');
        var bannerIc=st==='pass'?'✓':st.indexOf('locked')===0?'🔒':'';
        var lockNote='';
        if(st==='locked-xp')lockNote='<div class="dev-lock-notice"><span>🔒</span><span>Giai đoạn <b>'+escapeHtml(stage.name)+'</b> mở khoá khi đạt <b>'+fmt(stage.xpReq)+' XP</b>. Bạn đang có <b>'+fmt(myXp)+' XP</b> — còn thiếu <b>'+fmt(stage.xpReq-myXp)+' XP</b>. Hãy hoàn thành thêm bài ở Lộ trình chung để tích luỹ XP.</span></div>';
        else if(st==='locked-prev')lockNote='<div class="dev-lock-notice"><span>🔒</span><span>'+escapeHtml(devLockReason(pathId,found.gi,found.si))+'</span></div>';
        var group=path.groups[found.gi];
        var rows=group.stages.map(function(s,si){
          var sst=devStageStatus(pathId,found.gi,si);
          var nodeInner=sst==='pass'?'✓':sst.indexOf('locked')===0?'🔒':String(si+1);
          var nodeCls=sst==='pass'?'done':sst.indexOf('locked')===0?'locked':(s.id===devCareerStage?'current':'');
          var meta=sst==='pass'?'<span class="act">Đã hoàn thành</span>':sst==='open'?'<span class="act">Xem giai đoạn →</span>':'<span>Đang khoá — '+escapeHtml(devLockShort(pathId,found.gi,si))+'</span>';
          return '<div class="dev-trail-row'+(si%2===1?' flip':'')+'"><div class="dev-node-wrap">'+devStars(sst==='pass')+'<button class="dev-node '+nodeCls+'" type="button" data-dev-stage="'+s.id+'" aria-label="Giai đoạn '+(si+1)+': '+escapeHtml(s.name)+'">'+nodeInner+'</button></div><button class="dev-stage-card'+(sst==='pass'?' is-done':'')+(sst.indexOf('locked')===0?' is-locked':'')+'" type="button" data-dev-stage="'+s.id+'"><span class="dev-stage-type">Giai đoạn '+(si+1)+' · '+escapeHtml(s.name)+'</span><h4>'+escapeHtml(s.name)+'</h4><span class="dev-stage-meta"><span>'+escapeHtml(s.desc)+'</span>'+meta+'</span></button></div>';
        }).join('');
        var _isTT2=(pathId==='kythuat'&&stage.id==='tt2');
        var _banT=_isTT2?'Kỹ thuật Lv 1 · Lộ trình 30 bài kiến thức Laptop':stage.name;
        var _banD=_isTT2?('6 nhóm × 5 bài, mở khoá theo tuần — Nhóm '+laptopCurrentGroup()+' đang mở. Xem hết deck của nhóm rồi làm bài kiểm tra 10 câu.'):stage.desc;
        var _showLap=_isTT2&&(st==='open'||st==='pass');
        var _ph=_isTT2?'':'<div class="dev-placeholder"><b>Nội dung đang được chuẩn bị.</b> Bài học của giai đoạn “'+escapeHtml(stage.name)+'” sẽ xuất hiện tại đây khi có tài liệu đào tạo — hiện tại màn này dùng để duyệt cấu trúc lộ trình và logic khoá/mở.</div>';
        var _main=_showLap?laptopFrameHTML():('<div class="dev-trail" id="devTrail"><svg class="dev-trail-svg" id="devTrailSvg" aria-hidden="true"><path id="devTrailPathAll" fill="none" stroke="#eadfd9" stroke-width="3" stroke-linecap="round"/><path id="devTrailPathDone" fill="none" stroke="#f45b18" stroke-width="3" stroke-linecap="round"/></svg>'+rows+'</div>'+_ph);
        body.innerHTML='<div class="dev-path-layout"><aside class="dev-side"><div class="dev-side-head"><p class="kicker">Lộ trình phát triển</p><h2>'+escapeHtml(path.title)+'</h2><p>'+escapeHtml(path.headSub)+'</p></div><div class="dev-side-groups">'+side+'</div></aside><section><div class="dev-banner"><div><h2>'+escapeHtml(_banT)+'</h2><p>'+escapeHtml(_banD)+'</p></div><span class="banner-ic">'+bannerIc+'</span></div>'+lockNote+_main+'</section></div>';
        body.querySelectorAll('[data-dev-stage]').forEach(function(b){b.addEventListener('click',function(){devCareerStage=b.getAttribute('data-dev-stage');renderDevCareer();if(window.innerWidth<=900){var bn=body.querySelector('.dev-banner');if(bn)bn.scrollIntoView({behavior:'smooth',block:'start'});}})});
        body.querySelectorAll('[data-laptop-deck]').forEach(function(b){b.addEventListener('click',function(){
          var _g=LAPTOP_GROUPS[Number(b.getAttribute('data-laptop-deck'))-1];
          if(_g)openLaptopGroupDeck(_g);
        })});
        wireLaptopQuiz();
        requestAnimationFrame(drawDevTrail);
      }
      function devSmoothPath(pts){
        if(pts.length<2)return '';
        var d='M '+pts[0].x+','+pts[0].y;
        for(var i=0;i<pts.length-1;i++){
          var p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
          var c1x=p1.x+(p2.x-p0.x)/6,c1y=p1.y+(p2.y-p0.y)/6;
          var c2x=p2.x-(p3.x-p1.x)/6,c2y=p2.y-(p3.y-p1.y)/6;
          d+=' C '+c1x.toFixed(1)+','+c1y.toFixed(1)+' '+c2x.toFixed(1)+','+c2y.toFixed(1)+' '+p2.x+','+p2.y;
        }
        return d;
      }
      function drawDevTrail(){
        var trail=document.getElementById('devTrail'),svg=document.getElementById('devTrailSvg');
        if(!trail||!svg||devScreen!=='career')return;
        var nodes=Array.prototype.slice.call(trail.querySelectorAll('.dev-node'));
        if(!nodes.length)return;
        var tr=trail.getBoundingClientRect();
        svg.setAttribute('viewBox','0 0 '+trail.offsetWidth+' '+trail.offsetHeight);
        var pts=nodes.map(function(n){
          var r=n.getBoundingClientRect();
          var isDone=n.className.indexOf('done')>-1,isCur=n.className.indexOf('current')>-1;
          return{x:Math.round(r.left-tr.left+r.width/2),y:Math.round(r.top-tr.top+r.height/2),state:isDone?'done':isCur?'current':'todo'};
        });
        var all=document.getElementById('devTrailPathAll');
        if(all)all.setAttribute('d',devSmoothPath(pts));
        var lastDone=-1;
        pts.forEach(function(pt,i){if(pt.state==='done'||pt.state==='current')lastDone=i});
        var dn=document.getElementById('devTrailPathDone');
        if(dn)dn.setAttribute('d',lastDone>0?devSmoothPath(pts.slice(0,lastDone+1)):'');
      }
      var devResizeTimer=null;
      window.addEventListener('resize',function(){clearTimeout(devResizeTimer);devResizeTimer=setTimeout(function(){drawDevTrail();},120)});
      function openDevModal(html){
        var m=document.getElementById('devModal'),box=document.getElementById('devModalBox');
        if(!m||!box)return;
        box.innerHTML=html;
        m.classList.add('open');
        var c=box.querySelector('#devModalClose');
        if(c)c.addEventListener('click',closeDevModal);
      }
      function closeDevModal(){var m=document.getElementById('devModal');if(m)m.classList.remove('open')}
      (function initDevPaths(){
        var cardsEl=document.getElementById('devCards');
        if(cardsEl)cardsEl.addEventListener('click',function(e){
          var b=e.target&&e.target.closest?e.target.closest('[data-dev-open]'):null;
          if(!b)return;
          var k=b.getAttribute('data-dev-open');
          if(k==='common')showDevScreen(primaryDevScreen());
          else if(k==='common-office')showDevScreen('common-office');
          else if(k==='doc')openAnnView();
          else if(k.indexOf('career:')===0)showDevScreen('career',k.slice(7));
        });
        var homeEl=document.getElementById('homeDevCards');
        if(homeEl)homeEl.addEventListener('click',function(e){
          var b=e.target&&e.target.closest?e.target.closest('[data-dev-open]'):null;
          if(!b)return;
          var k=b.getAttribute('data-dev-open');
          switchView('route');
          if(k==='common')showDevScreen(primaryDevScreen());
          else if(k==='common-office')showDevScreen('common-office');
          else if(k==='doc')openAnnView();
          else if(k.indexOf('career:')===0)showDevScreen('career',k.slice(7));
        });
        var bk=document.getElementById('devBackCareer');
        if(bk)bk.addEventListener('click',function(){showDevScreen(primaryDevScreen())});
        var tabs=document.getElementById('devTabs');
        if(tabs)tabs.addEventListener('click',function(e){
          var b=e.target&&e.target.closest?e.target.closest('[data-dev-tab]'):null;
          if(!b)return;
          var k=b.getAttribute('data-dev-tab');
          if(k==='common')showDevScreen('common');
          else if(k==='common-office')showDevScreen('common-office');
          else if(k==='doc')openAnnView();
          else if(k.indexOf('career:')===0)showDevScreen('career',k.slice(7));
        });
        var dm=document.getElementById('devModal');
        if(dm)dm.addEventListener('click',function(e){if(e.target===dm)closeDevModal()});
        document.addEventListener('keydown',function(e){if(e.key==='Escape'){var m=document.getElementById('devModal');if(m&&m.classList.contains('open'))closeDevModal()}});
        renderDevHub();
      })();
    })();

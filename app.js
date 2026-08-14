/* ============================================================
   THE PHANTOM STANDARD — Application Logic
   All data stored locally via localStorage. Nothing leaves this device.
   ============================================================ */

(function(){
  'use strict';

  const STORAGE_KEY = 'phantomStandardAppV1';
  const RING_CIRCUMFERENCE = 326.7256;

  // ---------------------------------------------------------
  // DEFAULT STATE
  // ---------------------------------------------------------
  function todayISO(){
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }

  function defaultState(){
    return {
      declaration: '',
      nonNeg: [
        'Start the day without surrendering the first hour to my phone.',
        'Complete one meaningful priority before entertainment.',
        'Train or walk.',
        'Keep a promise made to myself.',
        'Review the day honestly before sleep.'
      ],
      competence: { core:'', s1:'', s2:'', output:'' },
      startDate: todayISO(),
      autoAdvance: true,
      manualDay: 1,
      cycleNumber: 1,
      dailyLogs: {},       // key: "c{cycle}-d{day}" -> {morning,taskText,taskDone,physical,practiceWhat,practiceOutput,restraintNote,review,reviewCompleted,reviewShort,reviewCorrection}
      periodicReviews: {},  // key: "c{cycle}-{7|14|21|30}" -> {answers...}
      readingLog: {},       // key: "c{cycle}-d{day}" -> {read:bool, bookId, principle, application, action}
      shadowChecks: []      // [{date, answers:[12 bool], score}]
    };
  }

  function loadState(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    }catch(e){ return defaultState(); }
  }

  function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

  let state = loadState();

  // ---------------------------------------------------------
  // DAY / PHASE LOGIC
  // ---------------------------------------------------------
  function daysBetween(isoStart, isoEnd){
    const a = new Date(isoStart + 'T00:00:00');
    const b = new Date(isoEnd + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  }

  function getRawElapsedDay(){
    const diff = daysBetween(state.startDate, todayISO());
    return diff + 1; // day 1 on start date itself
  }

  function getCurrentDay(){
    if(!state.autoAdvance) return clamp(state.manualDay, 1, 30);
    const raw = getRawElapsedDay();
    return clamp(raw, 1, 30);
  }

  function isCycleComplete(){
    return state.autoAdvance && getRawElapsedDay() > 30;
  }

  function clamp(n, min, max){ return Math.max(min, Math.min(max, n)); }

  function getPhase(day){
    if(day <= 7)  return { num:1, name:'Order',       range:'Days 1–7',   focus:'Prove your decisions govern your day, not your moods.' };
    if(day <= 14) return { num:2, name:'Reliability',  range:'Days 8–14',  focus:'Make the same standards boring and automatic.' };
    if(day <= 21) return { num:3, name:'Competence',   range:'Days 15–21', focus:'Deliberate practice toward one core capability.' };
    return           { num:4, name:'Refinement',   range:'Days 22–30', focus:'Presence, restraint, and the monthly review.' };
  }

  function logKey(day){ return 'c' + state.cycleNumber + '-d' + day; }
  function reviewKey(period){ return 'c' + state.cycleNumber + '-' + period; }

  function getLog(day){
    const key = logKey(day);
    if(!state.dailyLogs[key]) state.dailyLogs[key] = {};
    return state.dailyLogs[key];
  }

  // ---------------------------------------------------------
  // CHECKLIST CONFIG PER PHASE
  // ---------------------------------------------------------
  function getChecklistConfig(phaseNum){
    const morning = {
      key:'morning', title:'Deliberate Morning',
      sub:'No phone in the first 30 minutes. Water, order, presence before reaction.'
    };
    const physical = {
      key:'physical', title:'Physical Activity',
      sub:'Train, walk, or recover. The machine that carries everything else.'
    };
    const review = {
      key:'review', title:'Evening Review Completed',
      sub:'Filled in honestly in the card below.'
    };
    const task = {
      key:'task', title:'One Important Task',
      sub:'Name it precisely. Define what "done" means. Finish it before lower-value work.',
      fields:[
        {key:'taskText', label:"Today's important result", placeholder:'A concrete result, not an activity...'},
        {key:'taskDone', label:'Definition of done', placeholder:'What exactly makes this complete?'}
      ]
    };
    const practice = {
      key:'practice', title:'Focused Practice Block',
      sub:'Deliberate practice toward your core capability — not passive study.',
      fields:[
        {key:'practiceWhat', label:'What did you practice?', placeholder:'Specific skill or weakness targeted...'},
        {key:'practiceOutput', label:'What did it produce?', placeholder:'A visible artifact, however small...'}
      ]
    };
    const restraint = {
      key:'restraint', title:'Restraint Practiced',
      sub:'Pause → Name → Separate → Choose → Respond.',
      fields:[
        {key:'restraintNote', label:'Describe the moment', placeholder:'What triggered it, and how did you respond?'}
      ]
    };

    if(phaseNum === 1 || phaseNum === 2) return [morning, task, physical, review];
    if(phaseNum === 3) return [morning, practice, physical, review];
    return [morning, task, restraint, review];
  }

  // ---------------------------------------------------------
  // STREAK LOGIC — "never miss twice"
  // ---------------------------------------------------------
  function dayFullyComplete(day){
    const log = state.dailyLogs[logKey(day)];
    if(!log) return false;
    const cfg = getChecklistConfig(getPhase(day).num);
    return cfg.every(item => !!log[item.key]);
  }

  function computeStreak(){
    const currentDay = getCurrentDay();

    // Streak counts backward from today, allowing a single missed day as "grace"
    // but resetting once two consecutive days are missed (the guide's own rule).
    let count = 0;
    let brokeByDouble = false;
    let d = currentDay;
    // if today complete, include it
    if(dayFullyComplete(currentDay)) { count++; d--; }
    else { d = currentDay - 1; }

    let consecMissWhileCounting = 0;
    while(d >= 1){
      if(dayFullyComplete(d)){
        count++;
        consecMissWhileCounting = 0;
      } else {
        consecMissWhileCounting++;
        if(consecMissWhileCounting >= 2){ break; }
      }
      d--;
    }

    return { count };
  }

  // ---------------------------------------------------------
  // CREED LINES
  // ---------------------------------------------------------
  const CREED_LINES = [
    'I will become reliable before I try to become impressive.',
    'My standards hold whether or not anyone is watching.',
    'I correct my failures precisely, without punishing myself.',
    'I choose the harder true sentence over the easier comfortable one.',
    'I do not need to win every exchange to protect my worth.',
    'I would rather be underestimated and consistent than admired and unreliable.',
    'Patience is ambition that has learned to wait.',
    'What I practice in private becomes what I am in public.',
    'I am allowed to be unfinished. I am not allowed to stop building.'
  ];

  // ---------------------------------------------------------
  // BOOKS
  // ---------------------------------------------------------
  const BOOKS = [
    { id:'atomic', title:'Atomic Habits', author:'James Clear', phases:[1,2],
      desc:'How identity is built through small repeated behaviours rather than motivation.' },
    { id:'practicing', title:'The Practicing Mind', author:'Thomas M. Sterner', phases:[2],
      desc:'Learn to tolerate repetition and place attention on the process, not the result.' },
    { id:'deepwork', title:'Deep Work', author:'Cal Newport', phases:[3],
      desc:'Recover control of your attention for cognitively demanding work.' },
    { id:'peak', title:'Peak', author:'Anders Ericsson & Robert Pool', phases:[3],
      desc:'Deliberate practice: targeted weaknesses, feedback, correction.' },
    { id:'meditations', title:'Meditations', author:'Marcus Aurelius', phases:[4],
      desc:'Character and restraint. One or two passages each morning.' }
  ];

  // ---------------------------------------------------------
  // PERIODIC REVIEW QUESTIONS
  // ---------------------------------------------------------
  const PERIODIC_REVIEWS = {
    7: { title:'Week 1 Review — Self-Authority', questions:[
      { key:'r1', label:'What promise did I keep most consistently?' },
      { key:'r2', label:'Where did I act beneath my standard, and what caused it?' },
      { key:'r3', label:'What single correction will I carry into Week 2?' }
    ]},
    14: { title:'Week 2 Review — Reliability', questions:[
      { key:'r1', label:'Did I miss twice in a row anywhere? What triggered it?' },
      { key:'r2', label:'Do I trust myself more this week than last week? Why or why not?' },
      { key:'r3', label:'What is the honest state of my "machine" — body, focus, mood?' }
    ]},
    21: { title:'Week 3 Review — Competence', questions:[
      { key:'r1', label:'What concrete thing did I produce this week that proves the skill?' },
      { key:'r2', label:'Where is my competence still genuinely weak?' },
      { key:'r3', label:"What will next week's practice specifically target?" }
    ]},
    30: { title:'The Monthly Review', questions:[
      { key:'r1', label:'Reading back my Day 1 declaration — does it still describe who I want to be?' },
      { key:'r2', label:'What is the strongest evidence this month that I am becoming this man?' },
      { key:'r3', label:"What is the one weakness that must be Month 2's central focus?" },
      { key:'r4', label:"What will Phase I of the next cycle look like?" }
    ]}
  };

  // ---------------------------------------------------------
  // SHADOW SELF-CHECK QUESTIONS
  // ---------------------------------------------------------
  const SHADOW_QUESTIONS = [
    "I've used being busy to avoid a conversation, feeling, or person I've been putting off.",
    "I've felt quiet contempt for someone who isn't disciplined the way I am.",
    "I've caught myself managing someone close to me like a project rather than a person.",
    "My internal voice after a mistake is harsher than the voice I'd use with a friend.",
    "I can't remember the last time I asked someone for real, non-logistical help.",
    "People close to me rarely, if ever, see me uncertain or struggling.",
    "Rest makes me anxious or feels like falling behind, rather than feeling restorative.",
    "I measure a day's worth almost entirely by output, rarely by connection or presence.",
    "I've dismissed a piece of feedback quickly because accepting it felt like weakness.",
    "I feel a flicker of superiority when I notice someone else's lack of discipline.",
    "I've skipped time with people I love to protect a routine that could have flexed.",
    "Achievement satisfies me for a shorter and shorter time before I need the next one."
  ];

  // ===========================================================
  // RENDER: TODAY TAB
  // ===========================================================
  function renderToday(){
    const day = getCurrentDay();
    const phase = getPhase(day);
    const cycleDone = isCycleComplete();

    document.getElementById('phasePill').textContent = 'Phase ' + toRoman(phase.num) + ' · ' + phase.name;
    document.getElementById('dayLabel').textContent = cycleDone
      ? 'Cycle ' + state.cycleNumber + ' Complete'
      : 'Day ' + day + ' of 30';

    document.getElementById('declarationStrip').textContent = state.declaration
      ? '"' + state.declaration + '"'
      : 'Set your declaration in the Standard tab.';

    // checklist
    const cfg = getChecklistConfig(phase.num);
    const log = getLog(day);
    const container = document.getElementById('todayChecklist');
    container.innerHTML = '';

    cfg.forEach(item => {
      const checked = !!log[item.key];
      const card = document.createElement('div');
      card.className = 'check-card' + (checked ? ' done' : '');

      let fieldsHtml = '';
      if(item.fields){
        fieldsHtml = '<div class="check-input-block">' + item.fields.map(f => {
          const val = log[f.key] || '';
          const isLong = f.key === 'taskDone' || f.key === 'restraintNote' || f.key === 'practiceOutput';
          return '<label>' + f.label + '</label>' +
            (isLong
              ? '<textarea rows="2" data-logfield="'+f.key+'" placeholder="'+f.placeholder+'">'+escapeHtml(val)+'</textarea>'
              : '<input type="text" data-logfield="'+f.key+'" placeholder="'+f.placeholder+'" value="'+escapeHtml(val)+'">')
          ;
        }).join('') + '</div>';
      }

      card.innerHTML =
        '<div class="check-toggle' + (checked?' checked':'') + '" data-checkkey="'+item.key+'"></div>' +
        '<div class="check-body">' +
          '<div class="check-title">' + item.title + '</div>' +
          '<div class="check-sub">' + item.sub + '</div>' +
          fieldsHtml +
        '</div>';

      container.appendChild(card);
    });

    // bind toggle clicks
    container.querySelectorAll('[data-checkkey]').forEach(el => {
      el.addEventListener('click', () => {
        const key = el.dataset.checkkey;
        const l = getLog(day);
        l[key] = !l[key];
        saveState();
        renderToday();
        renderStreak();
      });
    });
    // bind field inputs
    container.querySelectorAll('[data-logfield]').forEach(el => {
      el.addEventListener('input', () => {
        const l = getLog(day);
        l[el.dataset.logfield] = el.value;
        saveState();
      });
    });

    // review fields
    const rc = document.getElementById('reviewCompleted');
    const rs = document.getElementById('reviewShort');
    const rr = document.getElementById('reviewCorrection');
    rc.value = log.reviewCompleted || '';
    rs.value = log.reviewShort || '';
    rr.value = log.reviewCorrection || '';
    [ [rc,'reviewCompleted'], [rs,'reviewShort'], [rr,'reviewCorrection'] ].forEach(([el,field]) => {
      el.oninput = () => { const l = getLog(day); l[field] = el.value; saveState(); };
    });

    // ring
    const totalItems = cfg.length;
    const doneItems = cfg.filter(i => log[i.key]).length;
    const pct = totalItems ? Math.round((doneItems/totalItems)*100) : 0;
    const offset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE * pct/100);
    document.getElementById('ringProgress').style.strokeDashoffset = offset;
    document.getElementById('ringPct').textContent = pct + '%';

    // creed line
    document.getElementById('creedLine').textContent = CREED_LINES[(day-1) % CREED_LINES.length];

    // periodic review banner
    renderPeriodicBanner(day);
  }

  function toRoman(n){ return ['','I','II','III','IV'][n] || String(n); }

  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function renderStreak(){
    const { count } = computeStreak();
    document.getElementById('streakChipCount').textContent = count;
    document.getElementById('streakText').textContent = count + '-day streak';
    const dot = document.getElementById('streakDot');
    const day = getCurrentDay();
    const yesterdayMissed = day > 1 && !dayFullyComplete(day-1) && !dayFullyComplete(day) ;
    dot.className = 'dot' + (count === 0 ? ' cold' : (yesterdayMissed ? ' warn' : ''));
  }

  // ---------------------------------------------------------
  // PERIODIC REVIEW BANNER
  // ---------------------------------------------------------
  function renderPeriodicBanner(day){
    const banner = document.getElementById('periodicReviewBanner');
    const milestones = [7,14,21,30];
    let targetMilestone = null;
    for(const m of milestones){
      const key = reviewKey(m);
      const completed = state.periodicReviews[key] && state.periodicReviews[key]._completed;
      if(day >= m && day <= m + 3 && !completed){ targetMilestone = m; }
    }

    if(!targetMilestone){
      banner.style.display = 'none';
      banner.dataset.formOpenFor = '';
      return;
    }

    banner.style.display = 'block';

    // Do not clobber a form the user is actively filling in for this same milestone
    if(banner.dataset.formOpenFor === String(targetMilestone)) return;

    const info = PERIODIC_REVIEWS[targetMilestone];
    banner.innerHTML =
      '<div class="banner-row">' +
        '<div>' +
          '<div class="banner-title">' + info.title + ' Unlocked</div>' +
          '<div class="banner-sub">Take five minutes before moving forward.</div>' +
        '</div>' +
        '<button class="btn btn-gold" id="openPeriodicReview">Open</button>' +
      '</div>';

    document.getElementById('openPeriodicReview').addEventListener('click', () => {
      banner.dataset.formOpenFor = String(targetMilestone);
      openPeriodicReviewForm(targetMilestone, banner);
    });
  }

  function openPeriodicReviewForm(milestone, banner){
    const info = PERIODIC_REVIEWS[milestone];
    const key = reviewKey(milestone);
    const existing = state.periodicReviews[key] || {};

    const formHtml =
      '<div class="banner-title" style="margin-bottom:12px;">' + info.title + '</div>' +
      info.questions.map(q => (
        '<div class="field" style="margin-bottom:12px;">' +
          '<label>' + q.label + '</label>' +
          '<textarea rows="2" data-reviewfield="'+q.key+'">' + escapeHtml(existing[q.key]||'') + '</textarea>' +
        '</div>'
      )).join('') +
      '<button class="btn btn-dark full" id="savePeriodicReviewBtn">Save Review</button>' +
      '<button class="btn btn-outline full" id="cancelPeriodicReviewBtn">Cancel</button>';

    banner.innerHTML = formHtml;
    banner.querySelectorAll('[data-reviewfield]').forEach(el => {
      el.oninput = () => {
        if(!state.periodicReviews[key]) state.periodicReviews[key] = {};
        state.periodicReviews[key][el.dataset.reviewfield] = el.value;
        saveState();
      };
    });
    document.getElementById('savePeriodicReviewBtn').addEventListener('click', () => {
      if(!state.periodicReviews[key]) state.periodicReviews[key] = {};
      state.periodicReviews[key]._completed = true;
      saveState();
      banner.dataset.formOpenFor = '';
      renderToday();
    });
    document.getElementById('cancelPeriodicReviewBtn').addEventListener('click', () => {
      banner.dataset.formOpenFor = '';
      renderToday();
    });
  }

  // ===========================================================
  // RENDER: STANDARD TAB
  // ===========================================================
  function renderStandard(){
    document.getElementById('declarationInput').value = state.declaration;

    const nonNegContainer = document.getElementById('nonNegList');
    nonNegContainer.innerHTML = state.nonNeg.map((v,i) =>
      '<div class="field"><label>Non-negotiable ' + (i+1) + '</label>' +
      '<input type="text" data-nonneg="'+i+'" value="'+escapeHtml(v)+'"></div>'
    ).join('');

    document.getElementById('autoAdvanceToggle').checked = state.autoAdvance;
    document.getElementById('manualDayRow').style.display = state.autoAdvance ? 'none' : 'flex';
    document.getElementById('dayValue').textContent = state.manualDay;

    const day = getCurrentDay();
    const phase = getPhase(day);
    document.getElementById('phaseOverview').innerHTML =
      '<strong>Phase ' + toRoman(phase.num) + ' · ' + phase.name + '</strong> (' + phase.range + ')<br>' + phase.focus;

    document.getElementById('coreCapability').value = state.competence.core || '';
    document.getElementById('supportCapability1').value = state.competence.s1 || '';
    document.getElementById('supportCapability2').value = state.competence.s2 || '';
    document.getElementById('competenceOutput').value = state.competence.output || '';
  }

  // ===========================================================
  // RENDER: READ TAB
  // ===========================================================
  function renderReadTab(){
    const day = getCurrentDay();
    const phase = getPhase(day);
    const list = document.getElementById('bookList');
    list.innerHTML = BOOKS.map(book => {
      const isCurrent = book.phases.includes(phase.num);
      const readKey = logKey(day);
      const rl = state.readingLog[readKey] || {};
      const checked = rl.bookId === book.id && rl.read;
      return '<div class="book-row' + (isCurrent ? ' current' : '') + '">' +
        '<div class="book-check' + (checked?' checked':'') + '" data-bookid="'+book.id+'"></div>' +
        '<div>' +
          '<div class="book-title">' + book.title + '</div>' +
          '<div class="book-author">' + book.author + '</div>' +
          '<div class="book-desc">' + book.desc + '</div>' +
          (isCurrent ? '<div class="book-phase-tag">Current for Phase ' + toRoman(phase.num) + '</div>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    list.querySelectorAll('[data-bookid]').forEach(el => {
      el.addEventListener('click', () => {
        const readKey = logKey(day);
        if(!state.readingLog[readKey]) state.readingLog[readKey] = {};
        const rl = state.readingLog[readKey];
        if(rl.bookId === el.dataset.bookid){
          rl.read = !rl.read;
        } else {
          rl.bookId = el.dataset.bookid;
          rl.read = true;
        }
        saveState();
        renderReadTab();
      });
    });
  }

  // ===========================================================
  // RENDER: SHADOW TAB
  // ===========================================================
  function renderShadowTab(){
    const container = document.getElementById('shadowQuestions');
    if(!container.dataset.built){
      container.innerHTML = SHADOW_QUESTIONS.map((q,i) =>
        '<div class="shadow-q"><div class="shadow-check-toggle" data-sq="'+i+'"></div><div>'+q+'</div></div>'
      ).join('');
      container.dataset.built = '1';
      container.querySelectorAll('[data-sq]').forEach(el => {
        el.addEventListener('click', () => {
          el.classList.toggle('checked');
          updateShadowScore();
        });
      });
    }
    updateShadowScore();

    // monthly reminder
    const reminderCard = document.getElementById('shadowReminderCard');
    const last = state.shadowChecks[state.shadowChecks.length - 1];
    if(last){
      const daysSince = daysBetween(last.date, todayISO());
      reminderCard.style.display = daysSince >= 30 ? 'block' : 'none';
    } else {
      reminderCard.style.display = 'none';
    }

    renderShadowHistory();
  }

  function updateShadowScore(){
    const boxes = Array.from(document.querySelectorAll('#shadowQuestions [data-sq]'));
    const checked = boxes.filter(b => b.classList.contains('checked')).length;
    document.getElementById('shadowScore').textContent = checked + ' of ' + boxes.length;
    let msg;
    if(checked <= 2) msg = 'A normal range while holding high standards. Nothing urgent here.';
    else if(checked <= 5) msg = 'Worth noticing. Address one or two of these this week via the Return Path.';
    else msg = 'This cluster deserves real attention now — start with the Return Path below.';
    document.getElementById('shadowResultText').textContent = msg;
  }

  function renderShadowHistory(){
    const el = document.getElementById('shadowHistory');
    if(!state.shadowChecks.length){
      el.innerHTML = '<p class="hint">No checks recorded yet.</p>';
      return;
    }
    el.innerHTML = state.shadowChecks.slice().reverse().map(c =>
      '<div class="shadow-history-row"><span class="shadow-history-date">'+c.date+'</span><span class="shadow-history-score">'+c.score+' / 12</span></div>'
    ).join('');
  }

  // ===========================================================
  // STATIC REFERENCE CONTENT (Portrait, Creed, Shadow forms, Return Path)
  // ===========================================================
  function injectReferenceContent(){
    document.getElementById('portraitBody').innerHTML = `
      <div class="read-chapter">
        <div class="rc-label">Chapter I</div>
        <h4>The Man Before the Name</h4>
        <p class="lead">He is not yet remarkable. That is the first thing to understand about him.</p>
        <p>There is no crowd around him, no title that impresses strangers, no story yet worth telling. He has not asked to be seen. He is still asking a quieter question: am I someone worth trusting?</p>
        <blockquote>He is not building a reputation. He is building the thing a reputation is eventually forced to describe.</blockquote>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter II</div>
        <h4>The Room Where It Began</h4>
        <p class="lead">There was an evening, ordinary in every visible way, when he stopped lying to himself.</p>
        <p>He noticed how often his mood, not his decision, determined his day. He asked a smaller, honest question: what is the one thing I repeatedly know I should do, and repeatedly fail to do? He began there — not because it was inspiring, but because it was true, and because it was his.</p>
        <blockquote>Every serious formation begins in an unremarkable room, with an uncomfortable and very specific admission.</blockquote>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter III</div>
        <h4>An Ordinary Tuesday</h4>
        <p class="lead">To understand him, do not watch his best day. Watch a day with nothing special about it at all.</p>
        <p>He wakes before he wants to, and gets up without debate. He begins the task he'd rather avoid, because resistance is simply what valuable work feels like at the start. Someone is short with him in a meeting; he pauses half a second longer than feels natural before answering the substance, not the tone. Nothing about this day would make a film. That is precisely the point.</p>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter IV</div>
        <h4>What He Refuses</h4>
        <p class="lead">His character is defined as much by what he declines as by what he pursues.</p>
        <p>He chooses to build value privately rather than chase visibility before it exists. He names failures precisely rather than explaining them away. He defends the objective, not the ego. He says "I don't know yet" rather than borrowing false certainty. He acts before motivation arrives, not after.</p>
        <blockquote>His standards are not a performance for others. They are a private agreement, renewed daily, that no one else is required to witness.</blockquote>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter V</div>
        <h4>The Discipline of Silence</h4>
        <p class="lead">He has learned that not every thought deserves to become a sentence.</p>
        <p>He no longer explains himself constantly. He does not announce plans he hasn't started. He tolerates being underestimated, and he lets criticism sit long enough to tell whether it's noise or a gift poorly delivered.</p>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter VI</div>
        <h4>How He Speaks, How He Listens</h4>
        <p class="lead">When he speaks, it tends to weigh a little more than it used to.</p>
        <p>He tries to actually receive what someone is saying before constructing his reply. He speaks more slowly, not performatively, simply because he no longer needs to fill silence with noise to prove he belongs in the room.</p>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter VII</div>
        <h4>The Long Patience</h4>
        <p class="lead">The hardest part of his formation was never the discipline itself. It was waiting for the discipline to matter.</p>
        <p>There were months where nothing visible changed, and no one congratulated him for the mornings he did not surrender. He learned to stop asking "is this working yet?" and started asking only "did I keep my standard today?"</p>
        <blockquote>A foundation, properly built, looks like nothing at all — right up until it is asked to hold the weight of something real, and it does.</blockquote>
      </div>
      <div class="read-chapter">
        <div class="rc-label">Chapter VIII</div>
        <h4>What the World Eventually Sees</h4>
        <p class="lead">One day, without a single dramatic event marking it, people begin to notice something they cannot quite name.</p>
        <p>He rarely needs to raise his voice to be heard. His word, once given, doesn't need checking twice. None of this happened because he pursued it directly — it happened because he became a man whose presence these things are the natural consequence of.</p>
        <blockquote>He did not set out to become undeniable. He set out to become someone he could rely on. Undeniable was simply what that looked like from the outside.</blockquote>
      </div>
    `;

    document.getElementById('creedBody').innerHTML =
      '<ul class="creed-list">' + CREED_LINES.map(l => '<li>'+l+'</li>').join('') + '</ul>';

    document.getElementById('shadowFormsBody').innerHTML = `
      <div class="shadow-form-block">
        <div class="sf-label">Curdled Form No. 1</div>
        <div class="sf-title">Discipline as Avoidance</div>
        <p class="sf-disguise">"I don't have time for that right now — I'm building something."</p>
        <p class="sf-body">Work and self-improvement become a socially acceptable way to avoid rest, grief, or intimacy. The schedule becomes a wall between him and whatever he doesn't want to sit with.</p>
        <div class="sf-tell"><strong>Notice:</strong> Is there a feeling I've been outrunning by staying busy? If rest feels like danger rather than recovery, this is likely happening.</div>
      </div>
      <div class="shadow-form-block">
        <div class="sf-label">Curdled Form No. 2</div>
        <div class="sf-title">Contempt Disguised as Standards</div>
        <p class="sf-disguise">"I don't associate with people who don't take themselves seriously."</p>
        <p class="sf-body">Respect for excellence slides into quiet contempt for anyone moving slower or struggling more visibly.</p>
        <div class="sf-tell"><strong>Notice:</strong> Your internal reaction to someone else's failure or slowness. Admiration for discipline shouldn't require condescension toward its absence.</div>
      </div>
      <div class="shadow-form-block">
        <div class="sf-label">Curdled Form No. 3</div>
        <div class="sf-title">Control Mistaken for Connection</div>
        <p class="sf-disguise">"I just want the people around me to have standards too."</p>
        <p class="sf-body">Self-command that works inward becomes controlling when aimed at other people — managed like habits, with quiet disappointment when they don't comply.</p>
        <div class="sf-tell"><strong>Notice:</strong> Are you loving people as they are, or managing them toward who you've decided they should become?</div>
      </div>
      <div class="shadow-form-block">
        <div class="sf-label">Curdled Form No. 4</div>
        <div class="sf-title">Self-Review Becomes Self-Punishment</div>
        <p class="sf-disguise">"I'm just holding myself accountable."</p>
        <p class="sf-body">The evening review turns into an internal courtroom — every missed target becomes evidence of unworthiness rather than information to act on.</p>
        <div class="sf-tell"><strong>Notice:</strong> Compare your internal tone after a mistake to the tone you'd use with someone you respect. If it's harsher, it isn't discipline anymore.</div>
      </div>
      <div class="shadow-form-block">
        <div class="sf-label">Curdled Form No. 5</div>
        <div class="sf-title">Isolation Mistaken for Strength</div>
        <p class="sf-disguise">"I handle things myself. I don't need to lean on anyone."</p>
        <p class="sf-body">Self-reliance, taken far enough, becomes an inability to ask for help or be genuinely known — mistaking never needing anyone for strength, when it's actually a fear of being seen as less capable.</p>
        <div class="sf-tell"><strong>Notice:</strong> The last time you asked for real, non-logistical help. If you can't remember, this is worth examining.</div>
      </div>
      <div class="shadow-form-block">
        <div class="sf-label">Curdled Form No. 6</div>
        <div class="sf-title">The Mask Becomes the Man</div>
        <p class="sf-disguise">"I don't let things get to me."</p>
        <p class="sf-body">Composure, genuinely useful under pressure, becomes a permanent performance even in private. Composure was supposed to be a skill. It has quietly become a hiding place.</p>
        <div class="sf-tell"><strong>Notice:</strong> Have the people closest to you ever seen you rattled or in need? If never, the mask may have replaced the man beneath it.</div>
      </div>
    `;

    document.getElementById('returnPathBody').innerHTML = `
      <ol class="return-path-list">
        <li><strong>Name it precisely, without drama.</strong> Not "I am broken," but "this week I used work to avoid a hard conversation with someone I love."</li>
        <li><strong>Add one relational non-negotiable, not just personal ones.</strong> E.g. "I will not let three days pass without genuinely checking in with someone I love, beyond logistics."</li>
        <li><strong>Practice being seen unfinished, on purpose.</strong> Tell one trusted person about a real difficulty this week.</li>
        <li><strong>Soften the evening review.</strong> Replace "I failed" with "here is what happened, and here is the adjustment," every time.</li>
        <li><strong>Schedule rest as a standard, not a reward.</strong> Treat one block of true rest each week as non-negotiable as your morning discipline.</li>
        <li><strong>Revisit this monthly.</strong> The shadow doesn't arrive once and leave — it's a tendency, worth checking against regularly.</li>
      </ol>
    `;
  }

  // ===========================================================
  // GLOBAL: SAVE HANDLERS
  // ===========================================================
  function bindStandardHandlers(){
    document.getElementById('saveDeclaration').addEventListener('click', () => {
      state.declaration = document.getElementById('declarationInput').value.trim();
      saveState();
      renderToday();
      flashBtn('saveDeclaration');
    });

    document.getElementById('saveNonNeg').addEventListener('click', () => {
      document.querySelectorAll('[data-nonneg]').forEach(el => {
        state.nonNeg[parseInt(el.dataset.nonneg)] = el.value.trim();
      });
      saveState();
      flashBtn('saveNonNeg');
    });

    document.getElementById('autoAdvanceToggle').addEventListener('change', (e) => {
      const turningOn = e.target.checked;
      const dayAtToggleTime = getCurrentDay(); // computed BEFORE the mode flips, using the still-current mode
      state.autoAdvance = turningOn;
      if(turningOn){
        // recalibrate startDate so "today" maps to the day we were just on manually
        const d = new Date();
        d.setDate(d.getDate() - (dayAtToggleTime - 1));
        state.startDate = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
      } else {
        state.manualDay = dayAtToggleTime;
      }
      saveState();
      renderStandard();
      renderToday();
      renderStreak();
      renderReadTab();
    });

    document.getElementById('dayMinus').addEventListener('click', () => {
      state.manualDay = clamp(state.manualDay - 1, 1, 30);
      saveState(); renderStandard(); renderToday(); renderStreak(); renderReadTab();
    });
    document.getElementById('dayPlus').addEventListener('click', () => {
      state.manualDay = clamp(state.manualDay + 1, 1, 30);
      saveState(); renderStandard(); renderToday(); renderStreak(); renderReadTab();
    });

    document.getElementById('newCycleBtn').addEventListener('click', () => {
      if(!confirm('Begin a new 30-day cycle? Your history stays saved, day resets to 1.')) return;
      state.cycleNumber += 1;
      state.startDate = todayISO();
      state.manualDay = 1;
      saveState();
      renderStandard(); renderToday(); renderStreak(); renderReadTab();
    });

    document.getElementById('saveCompetence').addEventListener('click', () => {
      state.competence = {
        core: document.getElementById('coreCapability').value.trim(),
        s1: document.getElementById('supportCapability1').value.trim(),
        s2: document.getElementById('supportCapability2').value.trim(),
        output: document.getElementById('competenceOutput').value.trim()
      };
      saveState();
      flashBtn('saveCompetence');
    });
  }

  function flashBtn(id){
    const btn = document.getElementById(id);
    const original = btn.textContent;
    btn.textContent = 'Saved ✓';
    setTimeout(() => { btn.textContent = original; }, 1400);
  }

  function bindShadowHandlers(){
    document.getElementById('saveShadowCheck').addEventListener('click', () => {
      const boxes = Array.from(document.querySelectorAll('#shadowQuestions [data-sq]'));
      const answers = boxes.map(b => b.classList.contains('checked'));
      const score = answers.filter(Boolean).length;
      state.shadowChecks.push({ date: todayISO(), answers, score });
      saveState();
      boxes.forEach(b => b.classList.remove('checked'));
      updateShadowScore();
      renderShadowTab();
      flashBtn('saveShadowCheck');
    });
  }

  function bindSettingsHandlers(){
    document.getElementById('exportBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type:'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'phantom-standard-backup-' + todayISO() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    document.getElementById('importInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if(!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try{
          const parsed = JSON.parse(reader.result);
          state = Object.assign(defaultState(), parsed);
          saveState();
          renderAll();
          alert('Backup restored successfully.');
        }catch(err){
          alert('This file could not be read as a valid backup.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
      if(!confirm('This will permanently erase all logs, reviews, and checks on this device. Continue?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState();
      saveState();
      renderAll();
    });
  }

  // ===========================================================
  // COLLAPSIBLES
  // ===========================================================
  function bindCollapsibles(){
    document.querySelectorAll('.collapsible-trigger').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        const isOpen = target.classList.contains('open');
        if(isOpen){
          target.style.maxHeight = null;
          target.classList.remove('open');
          btn.classList.remove('open');
        } else {
          target.classList.add('open');
          btn.classList.add('open');
          target.style.maxHeight = target.scrollHeight + 40 + 'px';
        }
      });
    });
  }

  // ===========================================================
  // TAB NAVIGATION
  // ===========================================================
  const TAB_TITLES = { today:'Today', standard:'Standard', read:'Read', shadow:'Shadow', settings:'Settings' };

  function bindTabs(){
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('tab-' + tab).classList.add('active');
        document.getElementById('topbarTitle').textContent = TAB_TITLES[tab];
        window.scrollTo(0,0);
        if(tab === 'read') renderReadTab();
        if(tab === 'shadow') renderShadowTab();
        if(tab === 'standard') renderStandard();
      });
    });
  }

  // ===========================================================
  // INIT
  // ===========================================================
  function renderAll(){
    renderToday();
    renderStandard();
    renderReadTab();
    renderShadowTab();
    renderStreak();
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectReferenceContent();
    bindTabs();
    bindStandardHandlers();
    bindShadowHandlers();
    bindSettingsHandlers();
    bindCollapsibles();
    renderAll();
  });

})();

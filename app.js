const $=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n)||0);
const DB_KEY='moneyMomentumDataV1';
const defaultData={income:[],expenses:[],bills:[],goals:[],reviews:[],settings:{}};
let data=loadData();
let deferredPrompt=null;

const quotes=[
  'Small choices, repeated consistently, create financial freedom.',
  'Your future is built with what you do with today’s paycheck.',
  'A budget is not punishment. It is a plan for your priorities.',
  'Progress matters more than perfection. Record the next transaction.',
  'Pay yourself first, then make the rest of your money follow the plan.',
  'Every dollar you direct on purpose becomes part of your momentum.',
  'Discipline today gives you more choices tomorrow.',
  'Saving is buying freedom for your future self.',
  'You do not need a perfect month. You need another intentional decision.',
  'Track it, understand it, improve it.'
];

function loadData(){try{return {...defaultData,...JSON.parse(localStorage.getItem(DB_KEY)||'{}')}}catch{return structuredClone(defaultData)}}
function saveData(){localStorage.setItem(DB_KEY,JSON.stringify(data));renderAll()}
function showToast(msg){$('toast').textContent=msg;$('toast').classList.remove('hidden');setTimeout(()=>$('toast').classList.add('hidden'),2600)}
function monthKey(date){return String(date||'').slice(0,7)}
function currentMonth(){return today().slice(0,7)}
function daysUntil(date){const a=new Date(today()+'T00:00:00');const b=new Date(date+'T00:00:00');return Math.ceil((b-a)/86400000)}
function escapeHtml(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}

function init(){
  $('quoteText').textContent=quotes[Math.floor(Math.random()*quotes.length)];
  ['incomeDate','expenseDate'].forEach(id=>$(id).value=today());
  setupTabs(); setupEvents(); renderAll();
  if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('installBtn').classList.remove('hidden')});
}

function setupTabs(){document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.tab,.view').forEach(x=>x.classList.remove('active'));btn.classList.add('active');$(btn.dataset.view).classList.add('active');window.scrollTo({top:0,behavior:'smooth'})}))}

function setupEvents(){
  $('installBtn').addEventListener('click',async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('installBtn').classList.add('hidden')});
  $('markReviewBtn').addEventListener('click',()=>{if(!data.reviews.includes(today()))data.reviews.push(today());saveData();showToast('Today’s review is complete.')});
  $('grossPay').addEventListener('input',calculateNet);$('deductions').addEventListener('input',calculateNet);
  $('payStubImage').addEventListener('change',previewStub);
  $('scanPayStubBtn').addEventListener('click',scanPayStub);
  $('saveIncomeBtn').addEventListener('click',saveIncome);
  $('saveExpenseBtn').addEventListener('click',saveExpense);
  $('saveBillBtn').addEventListener('click',saveBill);
  $('saveGoalBtn').addEventListener('click',saveGoal);
  $('analyzePurchaseBtn').addEventListener('click',analyzePurchase);
  $('allocationBtn').addEventListener('click',createAllocation);
  $('notifyBtn').addEventListener('click',enableNotifications);
  $('exportBtn').addEventListener('click',exportData);
  $('importFile').addEventListener('change',importData);
  $('clearBtn').addEventListener('click',()=>{if(confirm('Erase all Money Momentum data from this device?')){data=structuredClone(defaultData);saveData();showToast('All app data was erased.')}});
  document.body.addEventListener('click',e=>{const b=e.target.closest('[data-delete]');if(!b)return;const [type,index]=b.dataset.delete.split(':');if(confirm('Delete this entry?')){data[type].splice(Number(index),1);saveData()}});
}

function calculateNet(){const g=Number($('grossPay').value)||0,d=Number($('deductions').value)||0;if(g)$('netPay').value=Math.max(0,g-d).toFixed(2)}
function previewStub(){const f=$('payStubImage').files[0];if(!f)return;const url=URL.createObjectURL(f);$('payStubPreview').src=url;$('payStubPreview').classList.remove('hidden');$('ocrStatus').textContent='Image ready. Tap Read image to suggest values.'}

async function scanPayStub(){
  const file=$('payStubImage').files[0];if(!file){showToast('Select a pay-stub image first.');return}
  if(!window.Tesseract){$('ocrStatus').textContent='OCR could not load. Enter the paycheck fields manually.';return}
  $('ocrStatus').textContent='Reading the image on this device…';$('scanPayStubBtn').disabled=true;
  try{
    const result=await Tesseract.recognize(file,'eng',{logger:m=>{if(m.status==='recognizing text')$('ocrStatus').textContent=`Reading image… ${Math.round((m.progress||0)*100)}%`}});
    const text=result.data.text||''; suggestPayFields(text); $('ocrStatus').textContent='Suggested values added. Review every field before saving.';
  }catch(err){$('ocrStatus').textContent='The image could not be read clearly. Try a straight, well-lit photo or enter it manually.'}
  finally{$('scanPayStubBtn').disabled=false}
}

function suggestPayFields(text){
  const clean=text.replace(/,/g,'');
  const netPatterns=[/net\s*(?:pay|amount)?\s*[:$]?\s*(\d+\.\d{2})/i,/direct\s*deposit\s*[:$]?\s*(\d+\.\d{2})/i];
  const grossPatterns=[/gross\s*(?:pay|earnings)?\s*[:$]?\s*(\d+\.\d{2})/i,/total\s*earnings\s*[:$]?\s*(\d+\.\d{2})/i];
  const hourMatch=clean.match(/(?:regular|hours?)\s*[: ]\s*(\d{1,3}(?:\.\d{1,2})?)/i);
  const net=findPattern(clean,netPatterns), gross=findPattern(clean,grossPatterns);
  if(gross)$('grossPay').value=gross.toFixed(2); if(net)$('netPay').value=net.toFixed(2);
  if(gross&&net)$('deductions').value=Math.max(0,gross-net).toFixed(2); if(hourMatch)$('hoursWorked').value=hourMatch[1];
  const dateMatch=clean.match(/(?:pay\s*date|check\s*date)\s*[: ]\s*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/i);
  if(dateMatch){const d=new Date(dateMatch[1]);if(!isNaN(d))$('incomeDate').value=d.toISOString().slice(0,10)}
}
function findPattern(text,patterns){for(const p of patterns){const m=text.match(p);if(m)return Number(m[1])}return 0}

function saveIncome(){
  const net=Number($('netPay').value)||0;if(net<=0){showToast('Enter the net paycheck amount.');return}
  data.income.unshift({source:$('incomeSource').value.trim()||'Paycheck',date:$('incomeDate').value||today(),gross:Number($('grossPay').value)||0,deductions:Number($('deductions').value)||0,net,hours:Number($('hoursWorked').value)||0});
  ['incomeSource','grossPay','deductions','netPay','hoursWorked'].forEach(id=>$(id).value='');$('payStubImage').value='';$('payStubPreview').classList.add('hidden');$('ocrStatus').textContent='';saveData();showToast('Paycheck saved.')
}
function saveExpense(){const amount=Number($('expenseAmount').value)||0;if(amount<=0){showToast('Enter an expense amount.');return}data.expenses.unshift({date:$('expenseDate').value||today(),merchant:$('merchant').value.trim()||'Expense',category:$('expenseCategory').value,amount});$('merchant').value='';$('expenseAmount').value='';saveData();showToast('Expense saved.')}
function saveBill(){const amount=Number($('billAmount').value)||0;if(!$('billName').value.trim()||amount<=0||!$('billDue').value){showToast('Add the bill name, amount, and due date.');return}data.bills.push({name:$('billName').value.trim(),amount,due:$('billDue').value,repeat:$('billRepeat').value});['billName','billAmount','billDue'].forEach(id=>$(id).value='');saveData();showToast('Bill saved.')}
function saveGoal(){const target=Number($('goalTarget').value)||0;if(!$('goalName').value.trim()||target<=0){showToast('Add a goal name and target amount.');return}data.goals.push({name:$('goalName').value.trim(),target,current:Number($('goalCurrent').value)||0,date:$('goalDate').value});['goalName','goalTarget','goalCurrent','goalDate'].forEach(id=>$(id).value='');saveData();showToast('Savings goal saved.')}

function renderAll(){renderReminder();renderDashboard();renderIncome();renderExpenses();renderPlanning()}
function renderReminder(){const reviewed=data.reviews.includes(today());$('reminderCard').style.opacity=reviewed?'.72':'1';$('reminderText').textContent=reviewed?'You completed today’s review. Come back tomorrow and keep going.':'Add at least one transaction or review your dashboard today.';$('markReviewBtn').textContent=reviewed?'Completed':'Reviewed today'}
function renderDashboard(){
  const month=currentMonth();const income=data.income.filter(x=>monthKey(x.date)===month).reduce((a,x)=>a+Number(x.net),0);const spending=data.expenses.filter(x=>monthKey(x.date)===month).reduce((a,x)=>a+Number(x.amount),0);const savings=data.goals.reduce((a,x)=>a+Number(x.current),0);
  $('mIncome').textContent=money(income);$('mSpending').textContent=money(spending);$('mAvailable').textContent=money(income-spending);$('mSavings').textContent=money(savings);
  let score=0;if(data.income.length)score+=20;if(data.expenses.length)score+=15;if(income>0&&spending<=income)score+=25;if(data.goals.length)score+=15;if(savings>=1000)score+=15;if(data.reviews.slice(-7).length>=3)score+=10;score=Math.min(100,score);
  $('healthScore').textContent=score;$('healthBar').style.width=score+'%';const status=score>=80?'Strong':score>=60?'Improving':score>=35?'Building':'Getting started';$('healthBadge').textContent=status;
  $('healthAdvice').textContent=score>=80?'Keep tracking and direct increases in income toward goals and investing.':score>=60?'You have a good base. Strengthen your emergency fund and continue weekly reviews.':score>=35?'Record spending consistently and create at least one savings goal.':'Start by recording your next paycheck and your main monthly bills.';
  renderUpcomingBills();renderGoalSummary();
}
function renderUpcomingBills(){const items=data.bills.map((x,i)=>({...x,i,days:daysUntil(x.due)})).filter(x=>x.days>=-1).sort((a,b)=>a.days-b.days).slice(0,5);$('upcomingBills').innerHTML=items.length?items.map(x=>`<div class="list-row"><div><strong>${escapeHtml(x.name)}</strong><small>${x.days<0?'Overdue':x.days===0?'Due today':`Due in ${x.days} day${x.days===1?'':'s'}`} · ${escapeHtml(x.due)}</small></div><div><span class="amount">${money(x.amount)}</span><button class="delete" data-delete="bills:${x.i}" aria-label="Delete bill">Delete</button></div></div>`).join(''):'No bills added yet.'}
function renderGoalSummary(){if(!data.goals.length){$('goalSummary').innerHTML='Create a savings goal in the Plan section.';return}$('goalSummary').innerHTML=data.goals.slice(0,4).map(x=>{const p=Math.min(100,Math.round((Number(x.current)/Number(x.target))*100)||0);return `<div class="goal"><div class="goal-head"><span>${escapeHtml(x.name)}</span><span>${money(x.current)} / ${money(x.target)}</span></div><div class="progress"><div style="width:${p}%"></div></div></div>`}).join('')}
function renderIncome(){$('incomeList').innerHTML=data.income.length?data.income.slice(0,20).map((x,i)=>`<div class="list-row"><div><strong>${escapeHtml(x.source)}</strong><small>${escapeHtml(x.date)}${x.hours?` · ${x.hours} hours`:''}</small></div><div><span class="amount">${money(x.net)}</span><button class="delete" data-delete="income:${i}">Delete</button></div></div>`).join(''):'No income recorded.'}
function renderExpenses(){$('expenseList').innerHTML=data.expenses.length?data.expenses.slice(0,30).map((x,i)=>`<div class="list-row"><div><strong>${escapeHtml(x.merchant)}</strong><small>${escapeHtml(x.date)} · ${escapeHtml(x.category)}</small></div><div><span class="amount">-${money(x.amount)}</span><button class="delete" data-delete="expenses:${i}">Delete</button></div></div>`).join(''):'No expenses recorded.'}
function renderPlanning(){const bills=data.bills.map((x,i)=>`<div class="list-row"><div><strong>${escapeHtml(x.name)}</strong><small>Due ${escapeHtml(x.due)} · ${escapeHtml(x.repeat)}</small></div><div><span>${money(x.amount)}</span><button class="delete" data-delete="bills:${i}">Delete</button></div></div>`).join('');const goals=data.goals.map((x,i)=>`<div class="list-row"><div><strong>${escapeHtml(x.name)}</strong><small>${money(x.current)} saved of ${money(x.target)}${x.date?` · target ${escapeHtml(x.date)}`:''}</small></div><div><span>${Math.min(100,Math.round((x.current/x.target)*100)||0)}%</span><button class="delete" data-delete="goals:${i}">Delete</button></div></div>`).join('');$('planningList').innerHTML=bills+goals||'No bills or goals yet.'}

function analyzePurchase(){const price=Number($('purchasePrice').value)||0,reserve=Number($('reserveAmount').value)||0,savings=data.goals.reduce((a,x)=>a+Number(x.current),0);const month=currentMonth();const income=data.income.filter(x=>monthKey(x.date)===month).reduce((a,x)=>a+Number(x.net),0);const spending=data.expenses.filter(x=>monthKey(x.date)===month).reduce((a,x)=>a+Number(x.amount),0);const available=Math.max(0,income-spending);let verdict,detail;if(price<=0){showToast('Enter a purchase price.');return}if(savings-price>=reserve&&price<=available){verdict='Likely affordable';detail='Your current monthly cash flow and protected reserve can cover it. Confirm upcoming bills before purchasing.'}else if(savings-price>=reserve){verdict='Possible, but use caution';detail='Your reserve remains protected, but this purchase exceeds this month’s available cash flow.'}else{verdict='Wait and save first';detail=`This purchase would reduce your tracked savings below the ${money(reserve)} reserve you chose.`}$('purchaseResult').innerHTML=`<strong>${verdict}</strong><br>${detail}<br><span class="muted">Price: ${money(price)} · Available this month: ${money(available)} · Tracked savings: ${money(savings)}</span>`;$('purchaseResult').classList.remove('hidden')}
function createAllocation(){const latest=data.income[0];if(!latest){showToast('Add a paycheck first.');return}const net=Number(latest.net),s=Number($('savePercent').value)||0,i=Number($('investPercent').value)||0,d=Number($('debtPercent').value)||0;if(s+i+d>100){showToast('The percentages cannot total more than 100%.');return}const bills=data.bills.filter(x=>{const days=daysUntil(x.due);return days>=0&&days<=14}).reduce((a,x)=>a+Number(x.amount),0);const savings=net*s/100,invest=net*i/100,debt=net*d/100,spendable=Math.max(0,net-savings-invest-debt-bills);$('allocationResult').innerHTML=`<strong>Suggested plan for ${money(net)}</strong><br>Upcoming bills: ${money(bills)}<br>Emergency savings: ${money(savings)}<br>Investing: ${money(invest)}<br>Extra debt: ${money(debt)}<br><strong>Available spending: ${money(spendable)}</strong>`;$('allocationResult').classList.remove('hidden')}

async function enableNotifications(){if(!('Notification' in window)){showToast('Notifications are not supported in this browser.');return}const p=await Notification.requestPermission();if(p==='granted'){new Notification('Money Momentum',{body:'Reminders are enabled. Keep tracking your progress.',icon:'icons/icon-192.png'});showToast('Reminder notifications enabled.')}else showToast('Notification permission was not granted.')}
function exportData(){const blob=new Blob([JSON.stringify({app:'Money Momentum',version:1,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`money-momentum-backup-${today()}.json`;a.click();URL.revokeObjectURL(a.href)}
function importData(){const file=$('importFile').files[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const parsed=JSON.parse(r.result);data={...defaultData,...(parsed.data||parsed)};saveData();showToast('Backup imported.')}catch{showToast('That backup file could not be read.')}};r.readAsText(file)}

document.addEventListener('DOMContentLoaded',init);

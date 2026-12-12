const STORAGE_KEY = "purchase-manager.v1";

const SAMPLE_STATE = {
  plans: [
    {
      id: "plan-vitamin",
      name: "종합비타민 3개월분",
      category: "건강",
      expectedAmount: 45000,
      plannedDate: "2026-12-01",
      memo: "약국에서 3개월분"
    },
    {
      id: "plan-coat",
      name: "겨울 울 코트",
      category: "의류",
      expectedAmount: 180000,
      plannedDate: "2026-12-08",
      memo: "세일 기간 확인"
    },
    {
      id: "plan-purifier",
      name: "공기청정기",
      category: "가전",
      expectedAmount: 350000,
      plannedDate: "2026-12-20",
      memo: "필터 포함 모델"
    }
  ],
  history: [
    {
      id: "history-earphone",
      name: "무선 이어폰",
      category: "가전",
      amount: 89000,
      purchasedDate: "2026-11-20",
      memo: "쿠팡"
    },
    {
      id: "history-lamp",
      name: "책상 조명",
      category: "생활",
      amount: 32000,
      purchasedDate: "2026-11-12",
      memo: "네이버쇼핑"
    },
    {
      id: "history-water",
      name: "생수 2박스",
      category: "식료품",
      amount: 18900,
      purchasedDate: "2026-11-05",
      memo: "이마트"
    }
  ]
};

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const dashboardSummary = document.getElementById("dashboard-summary");
const planList = document.getElementById("plan-list");
const historyList = document.getElementById("history-list");
const planFlash = document.getElementById("plan-flash");
const historyFlash = document.getElementById("history-flash");
const completeModal = document.getElementById("complete-modal");
const completeForm = document.getElementById("complete-form");
const completeItem = document.getElementById("complete-item");
const completeHint = document.getElementById("complete-hint");
const completeAmount = document.getElementById("complete-amount");
const completeDate = document.getElementById("complete-date");
const completeError = document.getElementById("complete-error");
const completeCancel = document.getElementById("complete-cancel");

let state = loadState();
let completingId = null;
let completeTrigger = null;

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    const initial = clone(SAMPLE_STATE);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.plans) || !Array.isArray(parsed.history)) {
      throw new Error("저장된 데이터 형식이 올바르지 않습니다.");
    }
    return parsed;
  } catch (error) {
    console.error(error);
    const initial = clone(SAMPLE_STATE);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createId() {
  if (window.crypto && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("ko-KR")}원`;
}

function formatDate(iso) {
  if (!iso) return "-";
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${year}년 ${Number(month)}월 ${Number(day)}일`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function showFlash(element, message) {
  element.textContent = message;
  element.hidden = false;
}

function hideFlash(element) {
  element.hidden = true;
  element.textContent = "";
}

function readAmount(value) {
  if (value === "" || value === null || value === undefined) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount);
}

function sortedPlans() {
  return [...state.plans].sort((a, b) => String(a.plannedDate).localeCompare(String(b.plannedDate)));
}

function sortedHistory() {
  return [...state.history].sort((a, b) => String(b.purchasedDate).localeCompare(String(a.purchasedDate)));
}

function render() {
  const planTotal = state.plans.reduce((sum, item) => sum + Number(item.expectedAmount || 0), 0);
  const historyTotal = state.history.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  dashboardSummary.innerHTML = `
    <div class="search-box" aria-label="검색">
      <span>메모로나무 할인 검색!</span>
      <b aria-hidden="true">⌕</b>
    </div>
    <article class="notice-card">
      <div>
        <strong>놓치면 아쉬운 최저 혜택!</strong>
        <b>무료이용권 ~ 3만원 쿠폰</b>
      </div>
      <div class="coupon-badge">3만원<br><small>쿠폰</small></div>
    </article>
    <button class="event-button" type="button">지금 혜택 확인하기 <span>›</span></button>
    <div class="category-strip" aria-label="빠른 메뉴">
      <button type="button"><span>☕</span><b>카페/간식</b></button>
      <button type="button"><span>🍱</span><b>분식</b></button>
      <button type="button"><span>🍚</span><b>편의점</b></button>
      <button type="button"><span>🍲</span><b>한식</b></button>
      <button type="button"><span>🍔</span><b>패스트푸드</b></button>
    </div>
    <div class="summary-mini-grid">
      <article class="summary-card">
        <h3>구매 계획</h3>
        <p class="summary-count">${state.plans.length}건</p>
        <p class="summary-money">${formatMoney(planTotal)}</p>
      </article>
      <article class="summary-card">
        <h3>구매 이력</h3>
        <p class="summary-count">${state.history.length}건</p>
        <p class="summary-money">${formatMoney(historyTotal)}</p>
      </article>
    </div>
  `;

  planList.innerHTML = state.plans.length
    ? renderPlanTable(sortedPlans())
    : `<p class="empty">등록된 구매 계획이 없습니다.</p>`;

  historyList.innerHTML = state.history.length
    ? renderHistoryTable(sortedHistory())
    : `<p class="empty">등록된 구매 이력이 없습니다.</p>`;
}

function renderPlanTable(items) {
  const rows = items.map((item) => `
    <tr>
      <td data-label="품목">${escapeHtml(item.name)}</td>
      <td data-label="카테고리">${escapeHtml(item.category || "-")}</td>
      <td data-label="예정일">${formatDate(item.plannedDate)}</td>
      <td class="money" data-label="예상 금액">${formatMoney(item.expectedAmount)}</td>
      <td data-label="메모">${escapeHtml(item.memo || "-")}</td>
      <td class="cell-actions" data-label="관리">
        <div class="row-actions">
          <button class="btn btn-complete" type="button" data-action="complete" data-id="${escapeHtml(item.id)}">구매 완료</button>
          <button class="btn btn-delete" type="button" data-action="delete-plan" data-id="${escapeHtml(item.id)}">삭제</button>
        </div>
      </td>
    </tr>
  `).join("");

  return `
    <div class="table-wrap">
      <table>
        <caption class="sr-only">구매 계획 ${items.length}건</caption>
        <thead>
          <tr>
            <th scope="col">품목</th>
            <th scope="col">카테고리</th>
            <th scope="col">예정일</th>
            <th scope="col">예상 금액</th>
            <th scope="col">메모</th>
            <th scope="col">관리</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function renderHistoryTable(items) {
  const rows = items.map((item) => `
    <tr>
      <td data-label="품목">${escapeHtml(item.name)}</td>
      <td data-label="카테고리">${escapeHtml(item.category || "-")}</td>
      <td data-label="구매일">${formatDate(item.purchasedDate)}</td>
      <td class="money" data-label="실제 금액">${formatMoney(item.amount)}</td>
      <td data-label="메모">${escapeHtml(item.memo || "-")}</td>
      <td class="cell-actions" data-label="관리">
        <div class="row-actions">
          <button class="btn btn-delete" type="button" data-action="delete-history" data-id="${escapeHtml(item.id)}">삭제</button>
        </div>
      </td>
    </tr>
  `).join("");

  return `
    <div class="table-wrap">
      <table>
        <caption class="sr-only">구매 이력 ${items.length}건</caption>
        <thead>
          <tr>
            <th scope="col">품목</th>
            <th scope="col">카테고리</th>
            <th scope="col">구매일</th>
            <th scope="col">실제 금액</th>
            <th scope="col">메모</th>
            <th scope="col">관리</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function addPlan(form) {
  const data = new FormData(form);
  const amount = readAmount(data.get("expectedAmount"));
  const item = {
    id: createId(),
    name: String(data.get("name") || "").trim(),
    category: String(data.get("category") || "").trim(),
    expectedAmount: amount,
    plannedDate: String(data.get("plannedDate") || ""),
    memo: String(data.get("memo") || "").trim()
  };

  if (!item.name || !item.plannedDate || amount === null) return;

  state.plans.push(item);
  saveState();
  form.reset();
  form.elements.plannedDate.value = todayISO();
  hideFlash(historyFlash);
  showFlash(planFlash, `‘${item.name}’ 계획을 추가했습니다.`);
  render();
}

function addHistory(form) {
  const data = new FormData(form);
  const amount = readAmount(data.get("amount"));
  const item = {
    id: createId(),
    name: String(data.get("name") || "").trim(),
    category: String(data.get("category") || "").trim(),
    amount,
    purchasedDate: String(data.get("purchasedDate") || ""),
    memo: String(data.get("memo") || "").trim()
  };

  if (!item.name || !item.purchasedDate || amount === null) return;

  state.history.push(item);
  saveState();
  form.reset();
  form.elements.purchasedDate.value = todayISO();
  hideFlash(planFlash);
  showFlash(historyFlash, `‘${item.name}’ 이력을 추가했습니다.`);
  render();
}

function deletePlan(id) {
  const item = state.plans.find((plan) => plan.id === id);
  if (!item) return;
  if (!window.confirm(`‘${item.name}’ 계획을 삭제할까요?`)) return;

  state.plans = state.plans.filter((plan) => plan.id !== id);
  saveState();
  showFlash(planFlash, `‘${item.name}’ 계획을 삭제했습니다.`);
  render();
}

function deleteHistory(id) {
  const item = state.history.find((entry) => entry.id === id);
  if (!item) return;
  if (!window.confirm(`‘${item.name}’ 이력을 삭제할까요?`)) return;

  state.history = state.history.filter((entry) => entry.id !== id);
  saveState();
  showFlash(historyFlash, `‘${item.name}’ 이력을 삭제했습니다.`);
  render();
}

function openComplete(id, trigger) {
  const item = state.plans.find((plan) => plan.id === id);
  if (!item) return;

  completingId = id;
  completeTrigger = trigger;
  completeItem.textContent = item.name;
  completeHint.textContent = `예상 금액 ${formatMoney(item.expectedAmount)} · 예정일 ${formatDate(item.plannedDate)}`;
  completeAmount.value = item.expectedAmount;
  completeDate.value = todayISO();
  completeError.hidden = true;
  completeModal.hidden = false;
  document.body.classList.add("modal-open");
  completeAmount.focus();
  completeAmount.select();
}

function closeComplete() {
  completeModal.hidden = true;
  document.body.classList.remove("modal-open");
  completingId = null;
  completeError.hidden = true;
  if (completeTrigger) {
    completeTrigger.focus();
    completeTrigger = null;
  }
}

function confirmComplete(event) {
  event.preventDefault();
  const item = state.plans.find((plan) => plan.id === completingId);
  const amount = readAmount(completeAmount.value);
  const purchasedDate = completeDate.value;

  if (!item || amount === null || !purchasedDate) {
    completeError.textContent = "실제 금액과 구매일을 확인해 주세요.";
    completeError.hidden = false;
    return;
  }

  state.history.push({
    id: createId(),
    name: item.name,
    category: item.category,
    amount,
    purchasedDate,
    memo: item.memo
  });
  state.plans = state.plans.filter((plan) => plan.id !== item.id);
  saveState();
  closeComplete();
  showFlash(planFlash, `‘${item.name}’을 구매 이력으로 옮겼습니다.`);
  render();
}

function activateTab(nextTab) {
  tabs.forEach((tab) => {
    const selected = tab === nextTab;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;

    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    panel.hidden = !selected;
    panel.classList.toggle("is-active", selected);
  });

  nextTab.focus();
}

function trapModalTab(event) {
  if (event.key !== "Tab" || completeModal.hidden) return;
  const focusable = Array.from(completeModal.querySelectorAll("input, button")).filter((element) => !element.disabled);
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => activateTab(tab));

  tab.addEventListener("keydown", (event) => {
    const last = tabs.length - 1;
    let nextIndex = index;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = index === last ? 0 : index + 1;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = index === 0 ? last : index - 1;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = last;
    } else {
      return;
    }

    event.preventDefault();
    activateTab(tabs[nextIndex]);
  });
});

document.getElementById("plan-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addPlan(event.currentTarget);
});

document.getElementById("history-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addHistory(event.currentTarget);
});

document.body.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  if (button.dataset.action === "complete") openComplete(id, button);
  if (button.dataset.action === "delete-plan") deletePlan(id);
  if (button.dataset.action === "delete-history") deleteHistory(id);
});

completeForm.addEventListener("submit", confirmComplete);
completeCancel.addEventListener("click", closeComplete);

completeModal.addEventListener("click", (event) => {
  if (event.target === completeModal) closeComplete();
});

document.addEventListener("keydown", (event) => {
  if (completeModal.hidden) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeComplete();
    return;
  }
  trapModalTab(event);
});

document.querySelector('#plan-form [name="plannedDate"]').value = todayISO();
document.querySelector('#history-form [name="purchasedDate"]').value = todayISO();
render();

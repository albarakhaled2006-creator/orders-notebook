const ORDERS_KEY = "orderNotebook.data";
const STATUS = { preparing: "قيد التجهيز", ready: "جاهز", delivered: "تم التسليم", cancelled: "ملغي" };

const riyal = new Intl.NumberFormat("ar-SA-u-nu-latn", { maximumFractionDigits: 2 });
const fullDate = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long" });

const el = (id) => document.getElementById(id);
const price = (value) => `${riyal.format(value)} ر.س`;
const orderTotal = (order) => Math.round(order.quantity * order.unitPrice * 100) / 100;

const notebook = load();

function sampleData() {
  const hoursAgo = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
  return {
    nextNumber: 1005,
    orders: [
      { number: 1001, name: "أم عبدالله", phone: "0500000001", item: "معمول تمر، علبة كيلو", quantity: 2, unitPrice: 65, notes: "", status: "delivered", createdAt: hoursAgo(52) },
      { number: 1002, name: "نورة الشمري", phone: "0500000002", item: "كيكة تمر", quantity: 1, unitPrice: 90, notes: "بدون مكسرات", status: "ready", createdAt: hoursAgo(27) },
      { number: 1003, name: "خالد العتيبي", phone: "0500000003", item: "سمبوسة مجمدة، 50 حبة", quantity: 2, unitPrice: 55, notes: "لحم وجبن", status: "preparing", createdAt: hoursAgo(0) },
      { number: 1004, name: "سارة القحطاني", phone: "0500000004", item: "ورق عنب، صحن وسط", quantity: 1, unitPrice: 75, notes: "الاستلام بعد المغرب", status: "preparing", createdAt: hoursAgo(0) }
    ]
  };
}

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(ORDERS_KEY));
    if (stored && Array.isArray(stored.orders)) return stored;
  } catch (error) {
    console.warn("تعذر قراءة البيانات المحفوظة");
  }
  const data = sampleData();
  persist(data);
  return data;
}

function persist(data = notebook) {
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(data));
  } catch (error) {
    el("orderError").textContent = "تعذر حفظ البيانات في هذا المتصفح.";
  }
}

function toLatin(text) {
  return text
    .replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    .replace("٫", ".")
    .trim();
}

function numberFrom(id, pattern) {
  const value = toLatin(el(id).value);
  return pattern.test(value) ? Number(value) : NaN;
}

const readQuantity = () => numberFrom("quantity", /^\d+$/);
const readUnitPrice = () => numberFrom("unitPrice", /^\d+(\.\d{1,2})?$/);

function updateLiveTotal() {
  const total = orderTotal({ quantity: readQuantity(), unitPrice: readUnitPrice() });
  el("liveTotal").textContent = price(Number.isFinite(total) ? total : 0);
}

function collectOrder() {
  const order = {
    name: el("clientName").value.trim(),
    phone: toLatin(el("clientPhone").value).replace(/[\s-]/g, ""),
    item: el("itemName").value.trim(),
    quantity: readQuantity(),
    unitPrice: readUnitPrice(),
    notes: el("orderNotes").value.trim()
  };

  const problems = [
    ["clientName", order.name.length < 2, "اكتب اسم العميل."],
    ["clientPhone", !/^05\d{8}$/.test(order.phone), "رقم الجوال من 10 أرقام ويبدأ بـ 05."],
    ["itemName", order.item.length < 2, "اكتب اسم الصنف."],
    ["quantity", !(order.quantity >= 1), "الكمية عدد صحيح من 1 فأكثر."],
    ["unitPrice", !(order.unitPrice > 0), "اكتب سعر الوحدة أكبر من صفر."]
  ];

  problems.forEach(([id, failed]) => el(id).setAttribute("aria-invalid", failed));
  const failed = problems.filter((problem) => problem[1]);
  el("orderError").textContent = failed.map((problem) => problem[2]).join(" ");
  if (failed.length) {
    el(failed[0][0]).focus();
    return null;
  }
  return order;
}

function isToday(iso) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function renderStats() {
  const { orders } = notebook;
  const countBy = (status) => orders.filter((order) => order.status === status).length;
  el("statToday").textContent = orders.filter((order) => isToday(order.createdAt)).length;
  el("statPreparing").textContent = countBy("preparing");
  el("statReady").textContent = countBy("ready");
  el("statDelivered").textContent = countBy("delivered");
  const sales = orders
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + Math.round(orderTotal(order) * 100), 0);
  el("statSales").textContent = price(sales / 100);
}

function statusOptions(selected) {
  return Object.entries(STATUS).map(([value, label]) => new Option(label, value, false, value === selected));
}

function make(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function orderRow(order) {
  const heading = make("div", "", make("span", "order-number", `#${order.number}`), make("strong", "", order.name));
  const details = [`${order.item} - الكمية ${order.quantity} × ${price(order.unitPrice)}`, `${order.phone} - ${shortDate.format(new Date(order.createdAt))}`];
  if (order.notes) details.push(`ملاحظات: ${order.notes}`);

  const select = make("select", "", ...statusOptions(order.status));
  select.dataset.number = order.number;
  select.setAttribute("aria-label", `حالة الطلب ${order.number}`);

  const print = make("button", "", "طباعة الفاتورة");
  const remove = make("button", "", "حذف");
  [[print, "print"], [remove, "delete"]].forEach(([button, action]) => {
    button.type = "button";
    button.dataset.action = action;
    button.dataset.number = order.number;
  });

  return make(
    "li",
    `order order--${order.status}`,
    make("div", "order-top", heading, make("span", "order-total", price(orderTotal(order)))),
    ...details.map((text) => make("p", "order-detail", text)),
    make("div", "order-bottom", select, make("div", "order-buttons", print, remove))
  );
}

function renderList() {
  const query = toLatin(el("searchBox").value).replace(/^#/, "").toLowerCase();
  const status = el("statusFilter").value;
  const matches = notebook.orders
    .filter((order) => status === "all" || order.status === status)
    .filter((order) => !query || [order.name, order.phone, String(order.number)].some((field) => field.toLowerCase().includes(query)))
    .sort((a, b) => b.number - a.number);

  const list = el("orderList");
  if (!matches.length) {
    list.replaceChildren(make("li", "no-orders", notebook.orders.length ? "لا توجد طلبات مطابقة." : "لا توجد طلبات بعد."));
    return;
  }
  list.replaceChildren(...matches.map(orderRow));
}

function refresh() {
  renderStats();
  renderList();
}

function fillInvoice(order) {
  const table = document.createElement("table");
  const head = table.createTHead().insertRow();
  ["الصنف", "الكمية", "سعر الوحدة", "الإجمالي"].forEach((title) => head.append(make("th", "", title)));
  const row = table.createTBody().insertRow();
  [order.item, order.quantity, price(order.unitPrice), price(orderTotal(order))].forEach((value) => {
    row.insertCell().textContent = value;
  });

  el("invoice").replaceChildren(
    make("h2", "", `فاتورة طلب رقم ${order.number}`),
    make("p", "", `التاريخ: ${fullDate.format(new Date(order.createdAt))}`),
    make("p", "", `العميل: ${order.name}`),
    make("p", "", `الجوال: ${order.phone}`),
    make("p", "", `حالة الطلب: ${STATUS[order.status]}`),
    table,
    make("p", "invoice-total", `المبلغ الإجمالي: ${price(orderTotal(order))}`),
    make("p", "", order.notes ? `ملاحظات: ${order.notes}` : "")
  );
}

el("orderForm").addEventListener("submit", (event) => {
  event.preventDefault();
  el("savedMessage").textContent = "";
  const order = collectOrder();
  if (!order) return;

  const number = notebook.nextNumber++;
  notebook.orders.push({ number, ...order, status: "preparing", createdAt: new Date().toISOString() });
  persist();

  event.target.reset();
  updateLiveTotal();
  el("searchBox").value = "";
  el("statusFilter").value = "all";
  el("savedMessage").textContent = `تم حفظ الطلب رقم ${number}.`;
  refresh();
});

["quantity", "unitPrice"].forEach((id) => el(id).addEventListener("input", updateLiveTotal));
el("searchBox").addEventListener("input", renderList);
el("statusFilter").addEventListener("change", renderList);

el("orderList").addEventListener("change", (event) => {
  const order = notebook.orders.find((item) => item.number === Number(event.target.dataset.number));
  if (!order) return;
  order.status = event.target.value;
  persist();
  refresh();
});

el("orderList").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const order = notebook.orders.find((item) => item.number === Number(button.dataset.number));

  if (button.dataset.action === "print") {
    fillInvoice(order);
    window.print();
    return;
  }

  const dialog = el("deleteDialog");
  el("deleteText").textContent = `هل تريد حذف الطلب رقم ${order.number} الخاص بـ ${order.name}؟ لا يمكن استرجاعه بعد الحذف.`;
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue !== "yes") return;
    notebook.orders = notebook.orders.filter((item) => item !== order);
    persist();
    refresh();
  };
  dialog.showModal();
});

el("statusFilter").append(new Option("كل الحالات", "all"), ...statusOptions());
el("todayDate").textContent = fullDate.format(new Date());
updateLiveTotal();
refresh();

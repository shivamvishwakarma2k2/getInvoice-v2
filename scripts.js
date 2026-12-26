// Set default date to today
const today = new Date().toLocaleDateString("en-CA"); // local date, not UTC
document.getElementById("invoiceDate").value = today;

// Function to format date as dd/mm/yyyy
function formatDate(date) {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = String(date.getFullYear());
    return `${day}/${month}/${year}`;
}

// Function to delete a row
function deleteRow(button) {
    button.closest('tr').remove();
    updateRowNumbers();
    updateGrandTotal();
}

// Function to update row numbers after deletion
function updateRowNumbers() {
    const rows = document.querySelectorAll("#invoiceTable tbody tr");
    rows.forEach((row, index) => {
        row.cells[0].textContent = index + 1;
    });
}

// Function to add a new row
function addNewRow() {

    const tbody = document.querySelector("#invoiceTable tbody");
    const rowNumber = tbody.children.length + 1;
    const row = document.createElement("tr");
    row.innerHTML = `
        <td class="text-center">${rowNumber}</td>

        <td><textarea class="form-control particulars" rows="1" placeholder="Item or work description"></textarea></td>
        <td><input type="number" inputmode="decimal" class="form-control quantity" step="0.01" min="0"></td>
        <td><input type="number" inputmode="decimal" class="form-control rate" step="0.01" min="0"></td>
        <td><input type="number" inputmode="decimal" class="form-control amount" step="0.01" min="0"></td>
        <td><button class="btn delete" onclick="deleteRow(this)" aria-label="Delete item" title="Delete item"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button></td>
    `;
    tbody.appendChild(row);

    const quantityInput = row.querySelector(".quantity");
    const rateInput = row.querySelector(".rate");
    const amountInput = row.querySelector(".amount");

    const particulars = row.querySelector(".particulars");
    particulars.addEventListener("input", () => autoGrow(particulars));
    quantityInput.addEventListener("input", () => handleRowInput(row));
    rateInput.addEventListener("input", () => handleRowInput(row));
    amountInput.addEventListener("input", updateGrandTotal);
    amountInput.addEventListener("change", () => {
        if (amountInput.value) amountInput.value = (toPaise(amountInput.value) / 100).toFixed(2);
    });
    // Enter in Amount starts the next item
    amountInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") addRowAndShow();
    });
    return row;
}

// Add a row, bring it into view and start typing in it
function addRowAndShow() {
    const row = addNewRow();
    row.querySelector(".particulars").focus({ preventScroll: true });
    row.scrollIntoView({ behavior: "smooth", block: "center" });
}

function autoGrow(box) {
    box.style.height = "auto";
    box.style.height = box.scrollHeight + 2 + "px";
}

// Amount is calculated only when BOTH quantity and rate are filled
function handleRowInput(row) {
    const quantity = row.querySelector(".quantity").value;
    const rate = row.querySelector(".rate").value;
    const amountInput = row.querySelector(".amount");

    if (quantity !== "" && rate !== "") {
        amountInput.value = (linePaise(quantity, rate) / 100).toFixed(2);
        amountInput.readOnly = true;
    } else if (amountInput.readOnly) {
        amountInput.value = "";
        amountInput.readOnly = false;
    }
    updateGrandTotal();
}

// Rupees to whole paise, rounding half up (1.005 -> 101)
function toPaise(value) {
    return Math.round(Number((Math.max(0, parseFloat(value) || 0) * 100).toFixed(6)));
}

// Quantity x Rate in paise, using whole numbers to avoid decimal errors
function linePaise(quantity, rate) {
    const whole = (v) => Math.round(Math.max(0, parseFloat(v) || 0) * 1000);
    return Math.round((whole(quantity) * whole(rate)) / 10000);
}

// Indian number format: 1,50,000.00
function money(value) {
    return Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Function to update the grand total
function updateGrandTotal() {
    setTimeout(saveDraft);
    const amounts = document.querySelectorAll(".amount");
    let total = 0;
    amounts.forEach((input) => {
        total += toPaise(input.value);
    });

    const advance = toPaise(document.getElementById("deduction").value);
    const net = (total - advance) / 100;
    total /= 100;

    document.getElementById("grandTotal").textContent = `₹${money(total)}`;
    const label = net < 0 ? "Balance to Return" : "Final Payable";
    const value = `₹${money(Math.abs(net))}`;
    document.getElementById("netLabel").textContent = label;
    document.getElementById("netTotal").textContent = value;
    document.getElementById("barLabel").textContent = label;
    document.getElementById("barTotal").textContent = value;
}

// Event listener for deduction input
document
    .getElementById("deduction")
    .addEventListener("input", updateGrandTotal);

// Function to generate PDF
function buildPDF() {

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Shop header
    const line = (text, y, size, style, color) => {
        doc.setFont("times", style);
        doc.setFontSize(size);
        doc.setTextColor(...color);
        doc.text(text, 105, y, { align: "center" });
    };
    line(config.companyName, 18, 24, "bold", [200, 31, 54]);
    line(config.specialties, 25.5, 11, "bold", [42, 45, 67]);
    line(config.address, 31.5, 10, "normal", [80, 85, 100]);
    line("Mobile: " + config.mobile, 37, 10, "normal", [80, 85, 100]);
    doc.setDrawColor(200, 31, 54);
    doc.setLineWidth(0.6);
    doc.line(15, 41.5, 195, 41.5);

    // Bill To (left) and Date (right): small grey label above the value
    const selectedDate = document.getElementById("invoiceDate").value;
    const dateObj = selectedDate ? new Date(selectedDate) : new Date();
    const customer = document.getElementById("customerName").value.trim();
    const label = (text, x, align) => {
        doc.setFont("times", "normal");
        doc.setFontSize(10);
        doc.setTextColor(110, 115, 130);
        doc.text(text, x, 50, { align });
        doc.setFont("times", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(60, 65, 82);
    };
    label("Date", 195, "right");
    doc.text(formatDate(dateObj), 195, 56, { align: "right" });
    let tableStart = 63;
    if (customer) {
        label("Bill To", 15, "left");
        const lines = doc.splitTextToSize(customer, 120);
        doc.text(lines, 15, 56);
        tableStart += (lines.length - 1) * 5.5;
    }

    // Table data preparation
    const body = [];
    document
        .querySelectorAll("#invoiceTable tbody tr")
        .forEach((row) => {
            const particulars =
                row.querySelector(".particulars").value;
            const quantity = row.querySelector(".quantity").value;
            const rate = row.querySelector(".rate").value;
            const amount = row.querySelector(".amount").value;

            if (!particulars && !quantity && !rate && !amount) return;
            body.push([
                body.length + 1,
                particulars,
                quantity,
                rate === "" ? "" : money(rate),
                amount === "" ? "" : money(toPaise(amount) / 100),
            ]);
        });

    // Items table: open design with thin row dividers
    const navy = [42, 45, 67];
    const align = ["center", "left", "center", "right", "right"];
    doc.autoTable({
        startY: tableStart,
        head: [["No", "Particulars", "Quantity", "Rate (Rs.)", "Amount (Rs.)"]],
        body: body,
        theme: "plain",
        styles: { font: "times", fontSize: 11, textColor: 30, valign: "middle",
            cellPadding: { top: 2.4, bottom: 2.4, left: 4, right: 4 } },
        headStyles: { fillColor: [230, 233, 242], textColor: navy, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [248, 249, 251] },
        columnStyles: { 0: { cellWidth: 15 }, 2: { cellWidth: 23 }, 3: { cellWidth: 30 }, 4: { cellWidth: 35 } },
        margin: { top: 15, left: 15, right: 15, bottom: 20 },
        rowPageBreak: "avoid",
        didParseCell: (data) => {
            data.cell.styles.halign = align[data.column.index];
        },
        didDrawCell: (data) => {
            if (data.section !== "body") return;
            const bottom = data.cell.y + data.cell.height;
            doc.setDrawColor(220, 223, 230);
            doc.setLineWidth(0.2);
            doc.line(data.cell.x, bottom, data.cell.x + data.cell.width, bottom);
        },
    });

    const imgWidth = 42;
    const props = doc.getImageProperties(SIGNATURE);
    const imgHeight = (props.height / props.width) * imgWidth;
    const pageHeight = doc.internal.pageSize.height;

    // Keep totals, signature and message together
    let y = doc.lastAutoTable.finalY + 8;
    if (y + imgHeight + 65 > pageHeight - 15) {
        doc.addPage();
        y = 20;
    }

    // Totals box, lined up with the Amount column
    const rupees = (id) => document.getElementById(id).textContent.replace("₹", "Rs. ");
    const advance = toPaise(document.getElementById("deduction").value) / 100;
    const summary = (text, value) => {
        doc.setFont("times", "normal");
        doc.setFontSize(11);
        doc.setTextColor(90, 95, 110);
        doc.text(text, 119, y);
        doc.setTextColor(0, 0, 0);
        doc.text(value, 191, y, { align: "right" });
        y += 7.5;
    };
    y += 1;
    summary("Total Amount", rupees("grandTotal"));
    summary("Advance Paid", `Rs. ${money(advance)}`);
    doc.setFillColor(230, 233, 242);
    doc.rect(115, y - 3.5, 80, 12, "F");
    doc.setFont("times", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...navy);
    doc.text(document.getElementById("netLabel").textContent, 119, y + 4);
    doc.text(rupees("netTotal"), 191, y + 4, { align: "right" });

    // Signature block
    y += 17;
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    doc.addImage(SIGNATURE, "PNG", 150, y, imgWidth, imgHeight, undefined, "FAST");
    y += imgHeight + 5;
    doc.setDrawColor(150, 150, 150);
    doc.setLineWidth(0.2);
    doc.line(147, y, 195, y);
    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.text("Authorised Signatory", 171, y + 5, { align: "center" });

    // Thank you message
    y += 18;
    doc.setFont("times", "bold");
    doc.setFontSize(13);
    doc.setTextColor(220, 53, 69);
    doc.text("Thank You for Your Business!", 105, y, { align: "center" });
    doc.setFont("times", "normal");
    doc.setFontSize(11);
    doc.setTextColor(90, 95, 110);
    doc.text("We appreciate your trust and look forward to serving you again.", 105, y + 6, { align: "center" });

    // Page numbers, added after the page count is final
    const pages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFontSize(10);
        doc.text(`Page ${i} of ${pages}`, 105, pageHeight - 8, { align: "center" });
    }

    const userFilename = customer || "invoice";

    // Get current datetime in IST
    const now = new Date();
    const istTime = now.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    }).replace(/[/,: ]/g, '_'); // Replace separators with _

    const filename = `${userFilename}_${istTime}.pdf`;

    return { doc, filename, customer };
}

function generatePDF() {
    const { doc, filename } = buildPDF();
    doc.save(filename);
}

// Phones: opens the share menu with the PDF attached. Otherwise: download + open WhatsApp
async function sharePDF() {
    const { doc, filename, customer } = buildPDF();
    const status = document.getElementById("shareStatus");
    const file = new File([doc.output("blob")], filename, { type: "application/pdf" });
    const text = `Invoice from ${config.companyName}${customer ? " for " + customer : ""}. ${document.getElementById("netLabel").textContent}: ${document.getElementById("netTotal").textContent}`;
    status.textContent = "";

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({ files: [file], text });
        } catch (error) {
            if (error.name !== "AbortError") status.textContent = "Sharing failed. Use Download PDF and attach it in WhatsApp.";
        }
        return;
    }
    doc.save(filename);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    status.textContent = "PDF downloaded. Attach it to the WhatsApp message.";
}

// ---------- Bulk upload ----------
const COLUMNS = ["Particulars", "Quantity", "Rate", "Amount"];

function downloadSample() {
    if (!window.XLSX) return alert("Excel library did not load. Check your internet and refresh.");
    const sheet = XLSX.utils.aoa_to_sheet([COLUMNS]); // header row only
    sheet["!cols"] = [{ wch: 45 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Items");
    XLSX.writeFile(book, "invoice_sample.xlsx");
}

// "" stays "", "Rs. 1,500" becomes 1500, anything wrong becomes NaN
function toNumber(cell) {
    const text = String(cell).replace(/₹|rs\.?|,|\s/gi, "");
    if (text === "") return "";
    const n = Number(text);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
}

// Checks every row and records why a row is wrong
function importRows(table) {
    const clean = (c) => String(c).toLowerCase().replace(/\(.*?\)|₹/g, "").trim();
    const headerAt = table.findIndex((r) => r.map(clean).includes("particulars"));
    if (headerAt === -1) throw new Error('No "Particulars" column found. Use the Sample Excel format.');

    const header = table[headerAt].map(clean);
    const missing = COLUMNS.filter((name) => !header.includes(name.toLowerCase()));
    if (missing.length) throw new Error(`Missing column: ${missing.join(", ")}. Use the Sample Excel format.`);
    const index = COLUMNS.map((name) => header.indexOf(name.toLowerCase()));
    const items = [];
    const errors = [];
    const warnings = [];

    table.slice(headerAt + 1).forEach((cells, i) => {
        const raw = index.map((c) => String(cells[c] ?? "").trim());
        const [name, ...values] = raw;
        if (raw.every((v) => v === "")) return;
        if (/^(total( amount)?|advance( paid)?|final payable)$/i.test(name)) return;

        const rowNo = headerAt + i + 2; // Excel row number
        const [qty, rate, amount] = values.map(toNumber);
        const problems = [];
        if (!name) problems.push("Particulars is empty");
        [qty, rate, amount].forEach((n, k) => {
            if (Number.isNaN(n)) problems.push(`${COLUMNS[k + 1]} "${values[k]}" must be a number, 0 or more`);
        });
        const calculated = values[0] !== "" && values[1] !== "";
        if (!calculated && values[2] === "") problems.push("enter Amount, or both Quantity and Rate");

        if (problems.length) {
            errors.push(`Row ${rowNo}: ${problems.join("; ")}`);
            return;
        }
        if (calculated && amount !== "" && toPaise(amount) !== linePaise(qty, rate)) {
            warnings.push(`Row ${rowNo}: Amount ${money(amount)} replaced by ${qty} x ${rate} = ${money(linePaise(qty, rate) / 100)}`);
        }
        items.push([name, qty, rate, amount]);
    });
    return { items, errors, warnings };
}

// Message under the Upload button
function showReport(lines, type) {
    const status = document.getElementById("uploadStatus");
    status.textContent = lines.join("\n");
    status.className = `upload-status ${type}`;
    status.scrollIntoView({ behavior: "smooth", block: "center" });
}

function addItem([name, qty, rate, amount]) {
    const row = addNewRow();
    row.querySelector(".particulars").value = name;
    row.querySelector(".quantity").value = qty;
    row.querySelector(".rate").value = rate;
    row.querySelector(".amount").value = amount === "" ? "" : (toPaise(amount) / 100).toFixed(2);
    handleRowInput(row);
    autoGrow(row.querySelector(".particulars"));
}

document.getElementById("excelFile").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
        if (!window.XLSX) throw new Error("Excel library did not load. Check your internet and refresh.");
        const book = XLSX.read(await file.arrayBuffer());
        const sheet = book.Sheets[book.SheetNames[0]];
        const table = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", range: "A1:" + (sheet["!ref"] || "A1").split(":").pop() });
        const { items, errors, warnings } = importRows(table);
        if (!items.length) {
            throw new Error(["No valid items found in the file.", ...errors].join("\n"));
        }
        if (errors.length) {
            const shown = errors.slice(0, 10).join("\n") + (errors.length > 10 ? "\n..." : "");
            const goAhead = confirm(`${errors.length} row(s) have errors:\n\n${shown}\n\nOK: add only the ${items.length} correct rows\nCancel: add nothing, so you can fix the file`);
            if (!goAhead) {
                showReport(["Nothing added. Fix these rows and upload again:", ...errors], "error");
                event.target.value = "";
                return;
            }
        }

        // Remove untouched blank rows, keep anything already typed
        document.querySelectorAll("#invoiceTable tbody tr").forEach((row) => {
            const boxes = [...row.querySelectorAll("input, textarea")];
            if (boxes.every((b) => !b.value)) row.remove();
        });
        items.forEach(addItem);
        updateRowNumbers();
        updateGrandTotal();
        const lines = [`${items.length} items added.`];
        if (errors.length) lines.push(`Not added (${errors.length}):`, ...errors);
        if (warnings.length) lines.push("Please check:", ...warnings);
        showReport(lines, errors.length ? "error" : warnings.length ? "warning" : "success");
    } catch (error) {
        showReport(["Upload failed. " + error.message], "error");
    }
    event.target.value = ""; // allow the same file again
});

// Add initial row when the page loads
addNewRow();

// Shop header comes from config.js
document.getElementById("shopName").textContent = config.companyName;
document.getElementById("shopInfo").textContent = `${config.specialties} | Mobile: ${config.mobile}`;
window.addEventListener("resize", () => document.querySelectorAll(".particulars").forEach(autoGrow));

// ---------- Auto-save (kept in this browser only) ----------
const DRAFT_KEY = "invoiceDraft";
const FIELDS = [".particulars", ".quantity", ".rate", ".amount"];
const BILL_FIELDS = ["customerName", "invoiceDate", "deduction"];

function saveDraft() {
    const rows = [...document.querySelectorAll("#invoiceTable tbody tr")];
    const draft = {
        bill: BILL_FIELDS.map((id) => document.getElementById(id).value),
        rows: rows.map((row) => FIELDS.map((f) => row.querySelector(f).value)),
    };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* storage blocked */ }
}

function loadDraft() {
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch (e) { /* ignore bad data */ }
    if (!draft) return;
    BILL_FIELDS.forEach((id, i) => (document.getElementById(id).value = draft.bill[i]));
    document.querySelector("#invoiceTable tbody").innerHTML = "";
    draft.rows.forEach((values) => {
        const row = addNewRow();
        FIELDS.forEach((f, i) => (row.querySelector(f).value = values[i]));
                handleRowInput(row); // recalculate saved rows
        autoGrow(row.querySelector(".particulars"));
    });
    updateGrandTotal();
}

function newBill() {
    if (!confirm("Clear this bill and start a new one?")) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* storage blocked */ }
    BILL_FIELDS.forEach((id) => (document.getElementById(id).value = ""));
    document.getElementById("invoiceDate").value = new Date().toLocaleDateString("en-CA");
    document.querySelector("#invoiceTable tbody").innerHTML = "";
    document.getElementById("uploadStatus").textContent = "";
    document.getElementById("uploadStatus").className = "upload-status";
    addNewRow();
    updateGrandTotal();
}

loadDraft();
document.addEventListener("input", saveDraft);

// No negative numbers in any number box
document.addEventListener("change", (event) => {
    const box = event.target;
    if (box.type === "number" && Number(box.value) < 0) {
        box.value = 0;
        box.dispatchEvent(new Event("input", { bubbles: true }));
    }
});

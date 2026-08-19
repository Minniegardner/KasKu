/**
 * Generator PDF laporan kas (jsPDF + autotable).
 * Format formal: kop laporan, ringkasan keuangan, tabel pembayaran per siswa,
 * daftar tunggakan, daftar pengeluaran + watermark "Dibuat sama Theo".
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Laporan } from "./report";
import { rupiah, rupiahAngka } from "./format";

const INK: [number, number, number] = [15, 23, 42];
const BLUE: [number, number, number] = [37, 99, 235];
const GREEN: [number, number, number] = [22, 163, 74];
const RED: [number, number, number] = [220, 38, 38];
const AMBER: [number, number, number] = [180, 83, 9];
const GRAY: [number, number, number] = [100, 116, 139];
const LIGHT: [number, number, number] = [241, 245, 249];

function lastY(doc: jsPDF): number {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 0;
}

function sectionTitle(doc: jsPDF, y: number, text: string): number {
  doc.setFillColor(...BLUE);
  doc.rect(40, y - 9, 4, 12, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  doc.text(text, 50, y);
  return y + 8;
}

/** Gambar kacamata hitam kecil (font bawaan jsPDF tidak bisa render emoji). */
function drawShades(doc: jsPDF, x: number, y: number, color: [number, number, number]): number {
  doc.setFillColor(...color);
  doc.setDrawColor(...color);
  doc.setLineWidth(0.9);
  doc.roundedRect(x, y, 5, 3.6, 1.3, 1.3, "F");
  doc.roundedRect(x + 6.6, y, 5, 3.6, 1.3, 1.3, "F");
  doc.line(x + 5, y + 1.1, x + 6.6, y + 1.1);
  doc.line(x, y + 0.9, x - 1.8, y + 0.1);
  doc.line(x + 11.6, y + 0.9, x + 13.4, y + 0.1);
  return 11.6; // lebar total ikon
}

const THEO: [number, number, number] = [71, 85, 105]; // slate-700 — tag footer tegas
const WATERMARK: [number, number, number] = [185, 197, 213]; // biru-abu yang jelas terbaca

export function downloadLaporanPDF(l: Laporan): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  /* ------------------------------- kop laporan ------------------------------ */
  doc.setFillColor(...INK);
  doc.rect(0, 0, W, 108, "F");
  doc.setFillColor(...BLUE);
  doc.rect(0, 108, W, 4, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.text("LAPORAN KAS KELAS", 40, 42);
  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text(`${l.namaKelas} — ${l.sekolah}`, 40, 62);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Periode: ${l.periodeLabel}${l.periodeTanggal ? `  (${l.periodeTanggal})` : ""}`, 40, 84);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Tahun Ajaran ${l.tahunAjaran}  •  Kas mingguan ${rupiah(l.kasMingguan)}  •  Dicetak ${l.dicetak}`, 40, 100);

  let y = 136;

  /* --------------------------- ringkasan keuangan --------------------------- */
  y = sectionTitle(doc, y, "Ringkasan Keuangan");
  autoTable(doc, {
    startY: y,
    margin: { left: 40, right: 40 },
    showHead: false,
    theme: "grid",
    styles: { font: "helvetica", fontSize: 9.5, cellPadding: 6, textColor: INK },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 220 },
      1: { halign: "right", fontStyle: "bold" },
    },
    alternateRowStyles: { fillColor: LIGHT },
    body: [
      ["Saldo awal periode", rupiah(l.saldoAwal)],
      ["Pemasukan kas", `+ ${rupiah(l.pemasukan)}`],
      ["Pengeluaran", `- ${rupiah(l.pengeluaran)}`],
      ["Saldo akhir periode", rupiah(l.saldoAkhir)],
    ],
    didParseCell: (data) => {
      if (data.column.index === 1) {
        const label = String(data.cell.raw);
        if (label.startsWith("+")) data.cell.styles.textColor = GREEN;
        if (label.startsWith("-")) data.cell.styles.textColor = RED;
      }
      if (data.row.index === 3) {
        data.cell.styles.fillColor = [219, 234, 254];
        data.cell.styles.textColor = [30, 64, 175];
      }
    },
  });
  y = lastY(doc) + 8;
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...GRAY);
  doc.text(`Saldo kas keseluruhan sampai sekarang: ${rupiah(l.saldoGlobal)}`, 40, y + 4);
  y += 22;

  /* ------------------------ pembayaran per siswa ---------------------------- */
  y = sectionTitle(doc, y, `Pembayaran per Siswa (${l.stats.aktif} siswa aktif)`);
  autoTable(doc, {
    startY: y,
    margin: { left: 40, right: 40 },
    theme: "grid",
    head: [["No", "Nama Siswa", "Status", `Lunas (${l.periodeLabel})`, "Dibayar", "Kekurangan"]],
    styles: { font: "helvetica", fontSize: 9, cellPadding: 5, textColor: INK },
    headStyles: { fillColor: INK, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: LIGHT },
    columnStyles: {
      0: { cellWidth: 28, halign: "center" },
      2: { cellWidth: 66, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 120 },
      4: { halign: "right" },
      5: { halign: "right" },
    },
    body: l.rows.map((r, i) => [
      String(i + 1),
      r.nama,
      r.status === "lunas" ? "LUNAS" : r.status === "sebagian" ? "SEBAGIAN" : "BELUM",
      r.status === "lunas" ? `${r.lunasCount}/${r.totalMinggu} minggu` : r.mingguKurang ? `Mg ${r.mingguKurang}` : "—",
      rupiahAngka(r.dibayar),
      r.kurang > 0 ? rupiahAngka(r.kurang) : "—",
    ]),
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 2) {
        const v = String(data.cell.raw);
        data.cell.styles.textColor = v === "LUNAS" ? GREEN : v === "SEBAGIAN" ? AMBER : RED;
      }
    },
  });
  y = lastY(doc) + 10;

  /* --------------------------- siswa belum lunas ---------------------------- */
  if (l.belum.length > 0) {
    if (y > H - 140) {
      doc.addPage();
      y = 60;
    }
    y = sectionTitle(doc, y, `Masih Nunggak (${l.belum.length} siswa)`);
    autoTable(doc, {
      startY: y,
      margin: { left: 40, right: 40 },
      theme: "grid",
      head: [["No", "Nama Siswa", "Minggu Nunggak", "Kekurangan"]],
      styles: { font: "helvetica", fontSize: 9, cellPadding: 5, textColor: INK },
      headStyles: { fillColor: RED, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [254, 242, 242] },
      columnStyles: { 0: { cellWidth: 28, halign: "center" }, 3: { halign: "right", fontStyle: "bold", textColor: RED } },
      body: l.belum.map((b, i) => [String(i + 1), b.nama, `Minggu ${b.minggu}`, rupiahAngka(b.kurang)]),
    });
    y = lastY(doc) + 10;
  }

  /* ------------------------------ pengeluaran ------------------------------- */
  // Semua pengeluaran ditampilkan: periode + umum + di luar periode, lengkap dengan subtotal.
  if (y > H - 160) {
    doc.addPage();
    y = 60;
  }
  const semuaPengeluaran = l.pengeluaranList.length + l.pengeluaranUmumList.length + l.pengeluaranLuarList.length;
  y = sectionTitle(doc, y, `Pengeluaran (${semuaPengeluaran} transaksi)`);
  if (semuaPengeluaran === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    doc.text("Belum ada pengeluaran yang tercatat.", 40, y + 8);
    y += 20;
  } else {
    const body: (string | number)[][] = [];
    let no = 0;
    const pushGrup = (judul: string, items: typeof l.pengeluaranList, subtotal: number) => {
      if (items.length === 0) return;
      body.push([{ content: `${judul} — ${items.length} transaksi`, colSpan: 5 } as unknown as string]);
      items.forEach((p) => {
        no += 1;
        body.push([String(no), p.tanggal, p.mingguLabel, p.keterangan, rupiahAngka(p.jumlah)]);
      });
      body.push([{ content: `Subtotal ${judul.split(" (")[0]}`, colSpan: 4 } as unknown as string, rupiahAngka(subtotal)]);
    };
    pushGrup("Pengeluaran Periode Ini", l.pengeluaranList, l.pengeluaranList.reduce((a, p) => a + p.jumlah, 0));
    pushGrup("Pengeluaran Umum (tanpa minggu)", l.pengeluaranUmumList, l.pengeluaranUmumTotal);
    pushGrup("Pengeluaran di Luar Periode", l.pengeluaranLuarList, l.pengeluaranLuarTotal);

    autoTable(doc, {
      startY: y,
      margin: { left: 40, right: 40 },
      theme: "grid",
      head: [["No", "Tanggal", "Minggu", "Keterangan", "Jumlah"]],
      styles: { font: "helvetica", fontSize: 9, cellPadding: 5, textColor: INK },
      headStyles: { fillColor: INK, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: LIGHT },
      columnStyles: { 0: { cellWidth: 28, halign: "center" }, 4: { halign: "right" } },
      body,
      foot: [["", "", "", "Total Seluruh Pengeluaran", rupiahAngka(l.pengeluaranGrandTotal)]],
      footStyles: { fillColor: [254, 226, 226], textColor: RED, fontStyle: "bold", halign: "right" },
      didParseCell: (data) => {
        // baris judul grup & subtotal diberi style khusus
        const rawCell = data.cell.raw as unknown;
        if (rawCell && typeof rawCell === "object" && "colSpan" in rawCell) {
          const isSubtotal = String((rawCell as { content?: unknown }).content ?? "").startsWith("Subtotal");
          data.cell.styles.fillColor = isSubtotal ? [254, 243, 199] : [226, 232, 240];
          data.cell.styles.textColor = isSubtotal ? [146, 64, 14] : [51, 65, 85];
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fontSize = 8.5;
        }
      },
    });
    y = lastY(doc) + 8;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(...GRAY);
    doc.text(
      `Catatan: pengeluaran periode ini yang masuk hitungan saldo = ${rupiah(l.pengeluaran)} (termasuk pengeluaran umum yang tanggalnya berada di dalam periode).`,
      40,
      y + 4,
      { maxWidth: W - 80 }
    );
    y += 24;
  }

  /* --------------------- watermark & footer di setiap halaman -------------------- */
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);

    // watermark diagonal besar di tengah halaman — terlihat jelas tapi tidak menutupi isi
    doc.setFont("helvetica", "bold");
    doc.setFontSize(34);
    doc.setTextColor(...WATERMARK);
    doc.text("Dibuat sama Theo", W / 2, H / 2, { align: "center", angle: 28, baseline: "middle" });

    // garis tipis pemisah footer
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.6);
    doc.line(40, H - 46, W - 40, H - 46);

    // tag tengah: ikon kacamata + "Dibuat sama Theo"
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...THEO);
    const label = "Dibuat sama Theo";
    const labelW = doc.getTextWidth(label);
    const sx = (W - (11.6 + 4 + labelW)) / 2 + 1.8;
    drawShades(doc, sx, H - 37.2, THEO);
    doc.text(label, sx + 15.6, H - 34);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text(`KasKu — ${l.namaKelas} • ${l.periodeLabel}`, 40, H - 24);
    doc.text(`Halaman ${i} dari ${pages}`, W - 40, H - 24, { align: "right" });
  }

  const namaFile = `Laporan_Kas_${l.namaKelas.replace(/[^a-zA-Z0-9]+/g, "_")}_Minggu_${l.dari}${l.dari !== l.sampai ? `-${l.sampai}` : ""}.pdf`;
  doc.save(namaFile);
  return namaFile;
}

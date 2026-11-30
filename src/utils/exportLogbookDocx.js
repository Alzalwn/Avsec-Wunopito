import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
  convertMillimetersToTwip
} from 'docx';
import { getNamaBulan } from '../components/avsec/LogbookPatroliPrint.jsx';

const CELL_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '000000'
};

const TABLE_BORDERS = {
  top: CELL_BORDER,
  bottom: CELL_BORDER,
  left: CELL_BORDER,
  right: CELL_BORDER,
  insideHorizontal: CELL_BORDER,
  insideVertical: CELL_BORDER
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF'
};

const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER
};

const CELL_MARGINS = {
  top: 70,
  bottom: 70,
  left: 90,
  right: 90
};

// Total lebar area cetak A4 (210mm - 10mm kiri - 10mm kanan = 190mm)
const COL_WIDTHS = [
  convertMillimetersToTwip(22.8), // 12% TANGGAL/JAM
  convertMillimetersToTwip(45.6), // 24% NAMA
  convertMillimetersToTwip(66.5), // 35% AREA PELAKSANAAN & PELAKSANAAN TUGAS
  convertMillimetersToTwip(34.2), // 18% LINK DOKUMENTASI
  convertMillimetersToTwip(20.9)  // 11% JAM MASUK & PULANG
];

function createMultilineParagraphs(text, runOptions = {}, alignment = AlignmentType.LEFT) {
  const lines = String(text || '').split(/\r?\n/);
  return lines.map(
    (line) =>
      new Paragraph({
        alignment,
        spacing: { before: 0, after: 20, line: 240 },
        children: [
          new TextRun({
            text: line,
            font: 'Calibri',
            size: 18,
            ...runOptions
          })
        ]
      })
  );
}

function createLinkParagraph(linkText) {
  const clean = String(linkText || '').trim();
  if (!clean) {
    return [new Paragraph({ children: [] })];
  }

  const isUrl = /^https?:\/\//i.test(clean);
  if (isUrl) {
    return [
      new Paragraph({
        spacing: { before: 0, after: 20, line: 220 },
        children: [
          new ExternalHyperlink({
            link: clean,
            children: [
              new TextRun({
                text: clean,
                font: 'Calibri',
                size: 16,
                color: '1D4ED8',
                underline: { type: UnderlineType.SINGLE }
              })
            ]
          })
        ]
      })
    ];
  }

  return createMultilineParagraphs(clean, { size: 16, color: '1D4ED8' });
}

function createHeaderCell(label, width) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    shading: {
      type: ShadingType.CLEAR,
      color: 'auto',
      fill: 'F2F2F2'
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 20, after: 20 },
        children: [
          new TextRun({
            text: label,
            font: 'Calibri',
            size: 18,
            bold: true,
            color: '000000'
          })
        ]
      })
    ]
  });
}

function createSignatureSpaceParagraphs(count = 3) {
  return Array.from({ length: count }, () =>
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 120 },
      children: [
        new TextRun({
          text: '',
          font: 'Times New Roman',
          size: 22
        })
      ]
    })
  );
}

export async function buildLogbookPatroliDocxBlob({
  dinas,
  bulan,
  tahun,
  rows,
  keteranganKosong,
  printMeta
}) {
  const dinasUpper = String(dinas || 'PAGI').toUpperCase();
  const namaBulanKapital = getNamaBulan(bulan).toUpperCase();

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      createHeaderCell('TANGGAL/JAM', COL_WIDTHS[0]),
      createHeaderCell('NAMA', COL_WIDTHS[1]),
      createHeaderCell('AREA PELAKSANAAN & PELAKSANAAN TUGAS', COL_WIDTHS[2]),
      createHeaderCell('LINK DOKUMENTASI', COL_WIDTHS[3]),
      createHeaderCell('JAM MASUK & PULANG', COL_WIDTHS[4])
    ]
  });

  const dataRows =
    rows.length > 0
      ? rows.map((row) => {
          const tanggalChildren = [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 20 },
              children: [
                new TextRun({
                  text: String(row.tanggal || ''),
                  font: 'Calibri',
                  size: 18
                })
              ]
            })
          ];
          if (row.jam) {
            tanggalChildren.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: String(row.jam),
                    font: 'Calibri',
                    size: 18
                  })
                ]
              })
            );
          }

          return new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: COL_WIDTHS[0], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: tanggalChildren
              }),
              new TableCell({
                width: { size: COL_WIDTHS[1], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createMultilineParagraphs(row.nama)
              }),
              new TableCell({
                width: { size: COL_WIDTHS[2], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createMultilineParagraphs(row.tugas)
              }),
              new TableCell({
                width: { size: COL_WIDTHS[3], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createLinkParagraph(row.link)
              }),
              new TableCell({
                width: { size: COL_WIDTHS[4], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createMultilineParagraphs(row.jamDinas, {}, AlignmentType.CENTER)
              })
            ]
          });
        })
      : [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 5,
                margins: { top: 180, bottom: 180, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: 'Tidak ada data pelaporan LogBook pada periode dan dinas ini.',
                        font: 'Calibri',
                        size: 18,
                        italics: true
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ];

  const mainTable = new Table({
    layout: TableLayoutType.FIXED,
    width: { size: convertMillimetersToTwip(190), type: WidthType.DXA },
    columnWidths: COL_WIDTHS,
    borders: TABLE_BORDERS,
    rows: [headerRow, ...dataRows]
  });

  const halfWidth = convertMillimetersToTwip(95);
  const signatureTopTable = new Table({
    layout: TableLayoutType.FIXED,
    width: { size: convertMillimetersToTwip(190), type: WidthType.DXA },
    columnWidths: [halfWidth, halfWidth],
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: halfWidth, type: WidthType.DXA },
            children: [new Paragraph({ children: [] })]
          }),
          new TableCell({
            width: { size: halfWidth, type: WidthType.DXA },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 120, after: 120 },
                children: [
                  new TextRun({
                    text: printMeta.tanggalCetak,
                    font: 'Times New Roman',
                    size: 22
                  })
                ]
              })
            ]
          })
        ]
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: halfWidth, type: WidthType.DXA },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'SUPERVISOR PATROLI & PENGAWASAN',
                    font: 'Times New Roman',
                    size: 22,
                    bold: true
                  })
                ]
              }),
              ...createSignatureSpaceParagraphs(3),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: printMeta.supervisorNama,
                    font: 'Times New Roman',
                    size: 22,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE }
                  })
                ]
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: printMeta.supervisorNip,
                    font: 'Times New Roman',
                    size: 22
                  })
                ]
              })
            ]
          }),
          new TableCell({
            width: { size: halfWidth, type: WidthType.DXA },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'KOMANDAN REGU PATROLI',
                    font: 'Times New Roman',
                    size: 22,
                    bold: true
                  })
                ]
              }),
              ...createSignatureSpaceParagraphs(3),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: printMeta.danruNama,
                    font: 'Times New Roman',
                    size: 22,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE }
                  })
                ]
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: printMeta.danruNip,
                    font: 'Times New Roman',
                    size: 22
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });

  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: `LOGBOOK DINAS ${dinasUpper}`,
          font: 'Calibri',
          size: 24,
          bold: true
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 200 },
      children: [
        new TextRun({
          text: `AVSEC ${namaBulanKapital} ${tahun}`,
          font: 'Calibri',
          size: 24,
          bold: true
        })
      ]
    }),
    mainTable
  ];

  if (keteranganKosong && keteranganKosong.trim() !== '') {
    children.push(
      new Paragraph({
        spacing: { before: 140, after: 80 },
        children: [
          new TextRun({
            text: keteranganKosong.trim(),
            font: 'Calibri',
            size: 19,
            italics: true
          })
        ]
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 160, after: 0 },
      children: []
    }),
    signatureTopTable,
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 280, after: 20 },
      children: [
        new TextRun({
          text: 'Mengetahui',
          font: 'Times New Roman',
          size: 22
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: 'KOORDINATOR UNIT AVSEC',
          font: 'Times New Roman',
          size: 22,
          bold: true
        })
      ]
    }),
    ...createSignatureSpaceParagraphs(3),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: printMeta.koordinatorNama,
          font: 'Times New Roman',
          size: 22,
          bold: true,
          underline: { type: UnderlineType.SINGLE }
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: printMeta.koordinatorNip,
          font: 'Times New Roman',
          size: 22
        })
      ]
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297)
            },
            margin: {
              top: convertMillimetersToTwip(12),
              bottom: convertMillimetersToTwip(12),
              left: convertMillimetersToTwip(10),
              right: convertMillimetersToTwip(10)
            }
          }
        },
        children
      }
    ]
  });

  return Packer.toBlob(doc);
}

export async function downloadLogbookPatroliDocx(params) {
  const blob = await buildLogbookPatroliDocxBlob(params);
  const dinasUpper = String(params.dinas || 'PAGI').toUpperCase();
  const namaBulanKapital = getNamaBulan(params.bulan).toUpperCase();
  const filename = `LOGBOOK DINAS ${dinasUpper} ${namaBulanKapital} ${params.tahun}.docx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

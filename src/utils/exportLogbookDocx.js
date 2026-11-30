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
const PATROLI_COL_WIDTHS = [
  convertMillimetersToTwip(22.8), // 12% TANGGAL/JAM
  convertMillimetersToTwip(45.6), // 24% NAMA
  convertMillimetersToTwip(66.5), // 35% AREA PELAKSANAAN & PELAKSANAAN TUGAS
  convertMillimetersToTwip(34.2), // 18% LINK DOKUMENTASI
  convertMillimetersToTwip(20.9)  // 11% JAM MASUK & PULANG
];

const PENYISIRAN_COL_WIDTHS = [
  convertMillimetersToTwip(24.7), // 13% TANGGAL/JAM
  convertMillimetersToTwip(43.7), // 23% NAMA
  convertMillimetersToTwip(58.9), // 31% TUGAS
  convertMillimetersToTwip(62.7)  // 33% LINK DOKUMENTASI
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

function createLinkParagraph(linkText, fontFamily = 'Calibri', fontSize = 16) {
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
                font: fontFamily,
                size: fontSize,
                color: '1D4ED8',
                underline: { type: UnderlineType.SINGLE }
              })
            ]
          })
        ]
      })
    ];
  }

  return createMultilineParagraphs(clean, { font: fontFamily, size: fontSize, color: '1D4ED8' });
}

function createHeaderCell(label, width, options = {}) {
  const {
    fill = 'F2F2F2',
    color = '000000',
    font = 'Calibri',
    size = 18
  } = options;

  const lines = String(label).split('\n');
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    shading: {
      type: ShadingType.CLEAR,
      color: 'auto',
      fill
    },
    children: lines.map(
      (line) =>
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20 },
          children: [
            new TextRun({
              text: line,
              font,
              size,
              bold: true,
              color
            })
          ]
        })
    )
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

function buildTanggalParagraphs(row, fontFamily = 'Calibri', fontSize = 18) {
  const paragraphs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20 },
      children: [
        new TextRun({
          text: String(row.tanggal || ''),
          font: fontFamily,
          size: fontSize
        })
      ]
    })
  ];

  if (row.jam) {
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 20 },
        children: [
          new TextRun({
            text: String(row.jam),
            font: fontFamily,
            size: fontSize
          })
        ]
      })
    );
  }

  return paragraphs;
}

export async function buildLogbookPatroliDocxBlob({
  mode = 'patroli',
  dinas,
  bulan,
  tahun,
  rows,
  keteranganKosong,
  printMeta
}) {
  const isPenyisiran = mode === 'penyisiran';
  const dinasUpper = String(dinas || 'PAGI').toUpperCase();
  const namaBulanKapital = getNamaBulan(bulan).toUpperCase();
  const colWidths = isPenyisiran ? PENYISIRAN_COL_WIDTHS : PATROLI_COL_WIDTHS;

  const headerRow = isPenyisiran
    ? new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          createHeaderCell('TANGGAL\n/JAM', colWidths[0], {
            fill: '2F5597',
            color: 'FFFFFF',
            font: 'Times New Roman',
            size: 19
          }),
          createHeaderCell('NAMA', colWidths[1], {
            fill: '2F5597',
            color: 'FFFFFF',
            font: 'Times New Roman',
            size: 19
          }),
          createHeaderCell('TUGAS', colWidths[2], {
            fill: '2F5597',
            color: 'FFFFFF',
            font: 'Times New Roman',
            size: 19
          }),
          createHeaderCell('LINK DOKUMENTASI', colWidths[3], {
            fill: '2F5597',
            color: 'FFFFFF',
            font: 'Times New Roman',
            size: 19
          })
        ]
      })
    : new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          createHeaderCell('TANGGAL/JAM', colWidths[0]),
          createHeaderCell('NAMA', colWidths[1]),
          createHeaderCell('AREA PELAKSANAAN & PELAKSANAAN TUGAS', colWidths[2]),
          createHeaderCell('LINK DOKUMENTASI', colWidths[3]),
          createHeaderCell('JAM MASUK & PULANG', colWidths[4])
        ]
      });

  const dataRows =
    rows.length > 0
      ? rows.map((row) => {
          if (isPenyisiran) {
            return new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: colWidths[0], type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  margins: CELL_MARGINS,
                  children: buildTanggalParagraphs(row, 'Times New Roman', 19)
                }),
                new TableCell({
                  width: { size: colWidths[1], type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  margins: CELL_MARGINS,
                  children: createMultilineParagraphs(row.nama, {
                    font: 'Times New Roman',
                    size: 19
                  })
                }),
                new TableCell({
                  width: { size: colWidths[2], type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  margins: CELL_MARGINS,
                  children: createMultilineParagraphs(row.tugas, {
                    font: 'Times New Roman',
                    size: 19
                  })
                }),
                new TableCell({
                  width: { size: colWidths[3], type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  margins: CELL_MARGINS,
                  children: createLinkParagraph(row.link, 'Times New Roman', 18)
                })
              ]
            });
          }

          return new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: colWidths[0], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: buildTanggalParagraphs(row)
              }),
              new TableCell({
                width: { size: colWidths[1], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createMultilineParagraphs(row.nama)
              }),
              new TableCell({
                width: { size: colWidths[2], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createMultilineParagraphs(row.tugas)
              }),
              new TableCell({
                width: { size: colWidths[3], type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: CELL_MARGINS,
                children: createLinkParagraph(row.link)
              }),
              new TableCell({
                width: { size: colWidths[4], type: WidthType.DXA },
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
                columnSpan: isPenyisiran ? 4 : 5,
                margins: { top: 180, bottom: 180, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: isPenyisiran
                          ? 'Tidak ada data pelaporan LogBook Penyisiran pada periode ini.'
                          : 'Tidak ada data pelaporan LogBook pada periode dan dinas ini.',
                        font: isPenyisiran ? 'Times New Roman' : 'Calibri',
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
    columnWidths: colWidths,
    borders: TABLE_BORDERS,
    rows: [headerRow, ...dataRows]
  });

  const halfWidth = convertMillimetersToTwip(95);
  const supervisorHeaderParagraphs = isPenyisiran
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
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
          children: [
            new TextRun({
              text: 'SUPERVISOR',
              font: 'Times New Roman',
              size: 22,
              bold: true
            })
          ]
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: 'PATROLI & PENGAWASAN',
              font: 'Times New Roman',
              size: 22,
              bold: true
            })
          ]
        })
      ]
    : [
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
        })
      ];

  const danruHeaderParagraphs = isPenyisiran
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: '', font: 'Times New Roman', size: 22 })]
        }),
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
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: '', font: 'Times New Roman', size: 22 })]
        })
      ]
    : [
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
        })
      ];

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
              ...supervisorHeaderParagraphs,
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
              ...danruHeaderParagraphs,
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

  const titleFont = isPenyisiran ? 'Times New Roman' : 'Calibri';
  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: isPenyisiran ? 'LOGBOOK PENYISIRAN AVSEC' : `LOGBOOK DINAS ${dinasUpper}`,
          font: titleFont,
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
          font: titleFont,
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
            font: isPenyisiran ? 'Times New Roman' : 'Calibri',
            size: 19,
            italics: true
          })
        ]
      })
    );
  }

  const koordinatorHeader = isPenyisiran
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 280, after: 40 },
          children: [
            new TextRun({
              text: 'KOORDINATOR UNIT AVSEC',
              font: 'Times New Roman',
              size: 22,
              bold: true
            })
          ]
        })
      ]
    : [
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
        })
      ];

  children.push(
    new Paragraph({
      spacing: { before: 160, after: 0 },
      children: []
    }),
    signatureTopTable,
    ...koordinatorHeader,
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
  const isPenyisiran = params.mode === 'penyisiran';
  const dinasUpper = String(params.dinas || 'PAGI').toUpperCase();
  const namaBulanKapital = getNamaBulan(params.bulan).toUpperCase();
  const filename = isPenyisiran
    ? `LOGBOOK PENYISIRAN AVSEC ${namaBulanKapital} ${params.tahun}.docx`
    : `LOGBOOK DINAS ${dinasUpper} ${namaBulanKapital} ${params.tahun}.docx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

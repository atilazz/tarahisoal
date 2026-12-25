import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { ListeningData } from '../data/listeningData';

const BORDER_THIN = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '334155',
};

const BORDER_NONE = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const TABLE_BORDERS = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
  insideHorizontal: BORDER_THIN,
  insideVertical: BORDER_THIN,
};

function faRun(text: string, opts?: { bold?: boolean; size?: number; color?: string }) {
  return new TextRun({
    text,
    bold: opts?.bold ?? false,
    size: opts?.size ?? 22,
    color: opts?.color ?? '0F172A',
    font: 'Tahoma',
    rightToLeft: true,
  });
}

function enRun(text: string, opts?: { bold?: boolean; size?: number; color?: string }) {
  return new TextRun({
    text,
    bold: opts?.bold ?? false,
    size: opts?.size ?? 22,
    color: opts?.color ?? '0F172A',
    font: 'Calibri',
    rightToLeft: false,
  });
}

function faPara(
  children: TextRun[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
  }
) {
  return new Paragraph({
    bidirectional: true,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spacingBefore ?? 40,
      after: opts?.spacingAfter ?? 80,
      line: 320,
    },
    children,
  });
}

function enPara(
  children: TextRun[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
  }
) {
  return new Paragraph({
    bidirectional: false,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spacingBefore ?? 40,
      after: opts?.spacingAfter ?? 70,
      line: 320,
    },
    children,
  });
}

export async function downloadListeningDocx(
  data: ListeningData,
  includeQ2 = false,
  renumberSequentially = false
): Promise<void> {
  const num1 = '1';
  const num2 = '2';
  const num3 = includeQ2 ? '3' : renumberSequentially ? '2' : '3';
  const num4 = includeQ2 ? '4' : renumberSequentially ? '3' : '4';

  // Q1 inner two-column borderless table (People | Traits)
  const q1InnerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: BORDER_NONE,
      bottom: BORDER_NONE,
      left: BORDER_NONE,
      right: BORDER_NONE,
      insideHorizontal: BORDER_NONE,
      insideVertical: BORDER_NONE,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            margins: { top: 40, bottom: 40, left: 60, right: 60 },
            children: data.q1.people.map((p) =>
              enPara([enRun(p, { size: 22 })], { spacingBefore: 20, spacingAfter: 40 })
            ),
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            margins: { top: 40, bottom: 40, left: 60, right: 60 },
            children: data.q1.traits.map((t) =>
              enPara([enRun(t, { size: 22 })], { spacingBefore: 20, spacingAfter: 40 })
            ),
          }),
        ],
      }),
    ],
  });

  // Q4 inner table (Name | personality)
  const q4InnerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 100, bottom: 100, left: 80, right: 80 },
            children: [
              enPara([enRun(data.q4.headers[0], { bold: true, size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingBefore: 10,
                spacingAfter: 10,
              }),
            ],
          }),
          new TableCell({
            width: { size: 66, type: WidthType.PERCENTAGE },
            shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 100, bottom: 100, left: 80, right: 80 },
            children: [
              enPara([enRun(data.q4.headers[1], { bold: true, size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingBefore: 10,
                spacingAfter: 10,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 180, bottom: 180, left: 80, right: 80 },
            children: [
              enPara([enRun(data.q4.rowValues[0], { size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingBefore: 10,
                spacingAfter: 10,
              }),
            ],
          }),
          new TableCell({
            width: { size: 66, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 180, bottom: 180, left: 80, right: 80 },
            children: [
              enPara([enRun(data.q4.rowValues[1], { size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingBefore: 10,
                spacingAfter: 10,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const rows: TableRow[] = [
    // Title Row
    new TableRow({
      children: [
        new TableCell({
          shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
          margins: { top: 100, bottom: 100, left: 120, right: 120 },
          children: [
            enPara([enRun(data.title, { bold: true, size: 28 })], {
              alignment: AlignmentType.CENTER,
              spacingBefore: 20,
              spacingAfter: 20,
            }),
          ],
        }),
      ],
    }),
    // Q1 Row
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          margins: { top: 120, bottom: 120, left: 140, right: 140 },
          children: [
            faPara([faRun(`${num1}- ${data.q1.prompt} (${data.q1.score})`, { bold: true, size: 22 })], {
              spacingAfter: 100,
            }),
            q1InnerTable,
          ],
        }),
      ],
    }),
  ];

  // Optional Q2 Row
  if (includeQ2) {
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            margins: { top: 120, bottom: 120, left: 140, right: 140 },
            children: [
              faPara([faRun(`${num2}- ${data.q2.prompt} (${data.q2.score})`, { bold: true, size: 22 })], {
                spacingAfter: 100,
              }),
              ...data.q2.statements.map((s) =>
                enPara([enRun(s, { size: 22 })], { spacingBefore: 20, spacingAfter: 40 })
              ),
            ],
          }),
        ],
      })
    );
  }

  // Q3 Row
  rows.push(
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          margins: { top: 120, bottom: 140, left: 140, right: 140 },
          children: [
            faPara([faRun(`${num3}- ${data.q3.prompt} (${data.q3.score})`, { bold: true, size: 22 })], {
              spacingAfter: 100,
            }),
            ...data.q3.questions.map((q) =>
              enPara([enRun(q, { size: 22 })], { spacingBefore: 30, spacingAfter: 60 })
            ),
          ],
        }),
      ],
    }),
    // Q4 Row
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          margins: { top: 120, bottom: 140, left: 140, right: 140 },
          children: [
            faPara([faRun(`${num4}- ${data.q4.prompt} (${data.q4.score})`, { bold: true, size: 22 })], {
              spacingAfter: 100,
            }),
            q4InnerTable,
          ],
        }),
      ],
    })
  );

  const mainTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows,
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        children: [mainTable],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = includeQ2
    ? 'listening-q1-2-3-4.docx'
    : 'listening-q1-3-4.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

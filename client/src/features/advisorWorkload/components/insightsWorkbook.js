import { strToU8, zipSync } from 'fflate';

const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006';
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xmlText = (value) =>
  String(value)
    // eslint-disable-next-line no-control-regex -- strip characters XML 1.0 cannot represent.
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '')
    .replace(/_x[0-9a-f]{4}_/gi, (escape) => '_x005F_' + escape.slice(1))
    .replace(
      /[<>&"']/g,
      (character) =>
        ({
          '<': '&lt;',
          '>': '&gt;',
          '&': '&amp;',
          '"': '&quot;',
          "'": '&apos;',
        })[character],
    );
const inline = (value) => '<is><t xml:space="preserve">' + xmlText(value) + '</t></is>';
export const percentCell = (value) =>
  Number.isFinite(value) ? { value: value / 100, style: 4 } : null;
const column = (index) => String.fromCharCode(65 + index);

function cell(value, coordinate, baseStyle) {
  const style = value?.style ?? baseStyle;
  const content = value?.value ?? value;
  if (typeof content === 'number' && Number.isFinite(content))
    return '<c r="' + coordinate + '" s="' + style + '"><v>' + content + '</v></c>';
  return (
    '<c r="' +
    coordinate +
    '" s="' +
    style +
    '" t="inlineStr">' +
    inline(content ?? 'Unavailable') +
    '</c>'
  );
}

function worksheet({ title, note, headers, rows, widths, chart }) {
  const last = column(headers.length - 1);
  const records = [[title], [note], [], headers, ...rows];
  return (
    '<worksheet xmlns="' +
    spreadsheet +
    '" xmlns:r="' +
    office +
    '"><sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/>' +
    '</sheetView></sheetViews><cols>' +
    widths
      .map(
        (width, i) =>
          '<col min="' +
          (i + 1) +
          '" max="' +
          (i + 1) +
          '" width="' +
          width +
          '" customWidth="1"/>',
      )
      .join('') +
    '</cols><sheetData>' +
    records
      .map((row, index) => {
        const number = index + 1;
        const style = index === 0 ? 1 : index === 3 ? 2 : index === 1 ? 3 : 0;
        const lines = Math.max(
          1,
          ...row.map((value, i) =>
            typeof value === 'string' ? Math.ceil(value.length / (widths[i] - 2)) : 1,
          ),
        );
        const height =
          index === 0 ? 27 : index === 3 || index === 1 ? 38 : Math.max(25, lines * 16);
        return (
          '<row r="' +
          number +
          '" ht="' +
          height +
          '" customHeight="1">' +
          row.map((value, i) => cell(value, column(i) + number, style)).join('') +
          '</row>'
        );
      })
      .join('') +
    '</sheetData><autoFilter ref="A4:' +
    last +
    records.length +
    '"/>' +
    '<mergeCells count="2"><mergeCell ref="A1:' +
    last +
    '1"/><mergeCell ref="A2:' +
    last +
    '2"/></mergeCells>' +
    (chart && rows.length ? '<drawing r:id="rId1"/>' : '') +
    '</worksheet>'
  );
}

const styles =
  '<styleSheet xmlns="' +
  spreadsheet +
  '">' +
  '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="17"/><color rgb="FF17365D"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5">' +
  [
    [0, 0, 0],
    [1, 0, 0],
    [2, 2, 0],
    [0, 0, 0],
    [0, 0, 10],
  ]
    .map(
      ([font, fill, format]) =>
        '<xf fontId="' +
        font +
        '" fillId="' +
        fill +
        '" numFmtId="' +
        format +
        '" borderId="0" xfId="0" applyAlignment="1" applyNumberFormat="1"><alignment vertical="center" wrapText="1"/></xf>',
    )
    .join('') +
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

const drawingNs = 'http://schemas.openxmlformats.org/drawingml/2006/';
function chartParts(sheet) {
  const { title, rows } = sheet;
  const last = rows.length + 4;
  const source = (col) => xmlText("'" + title + "'!$" + col + '$5:$' + col + '$' + last);
  const cache = (index) =>
    rows
      .map((row, i) => '<c:pt idx="' + i + '"><c:v>' + xmlText(row[index]) + '</c:v></c:pt>')
      .join('');
  const series = ['Approved', 'Completed']
    .map(
      (label, i) =>
        '<c:ser><c:idx val="' +
        i +
        '"/><c:order val="' +
        i +
        '"/><c:tx><c:v>' +
        label +
        '</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="' +
        (i ? '1F7A3A' : '176BC0') +
        '"/></a:solidFill></c:spPr><c:cat><c:strRef><c:f>' +
        source('A') +
        '</c:f><c:strCache><c:ptCount val="' +
        rows.length +
        '"/>' +
        cache(0) +
        '</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>' +
        source(column(i + 1)) +
        '</c:f><c:numCache><c:formatCode>0</c:formatCode><c:ptCount val="' +
        rows.length +
        '"/>' +
        cache(i + 1) +
        '</c:numCache></c:numRef></c:val></c:ser>',
    )
    .join('');
  const axis = (kind, id, location, cross) =>
    '<c:' +
    kind +
    '><c:axId val="' +
    id +
    '"/><c:scaling><c:orientation val="minMax"/>' +
    (kind === 'valAx' ? '<c:min val="0"/>' : '') +
    '</c:scaling><c:axPos val="' +
    location +
    '"/>' +
    (kind === 'valAx' ? '<c:majorGridlines/><c:numFmt formatCode="0" sourceLinked="0"/>' : '') +
    '<c:crossAx val="' +
    cross +
    '"/><c:crosses val="autoZero"/></c:' +
    kind +
    '>';
  return (
    '<c:chartSpace xmlns:c="' +
    drawingNs +
    'chart" xmlns:a="' +
    drawingNs +
    'main">' +
    '<c:chart><c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/>' +
    series +
    '<c:gapWidth val="100"/><c:axId val="100"/><c:axId val="200"/></c:barChart>' +
    axis('catAx', 100, 'b', 200) +
    axis('valAx', 200, 'l', 100) +
    '</c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:plotVisOnly val="1"/>' +
    '</c:chart></c:chartSpace>'
  );
}

const drawing =
  '<xdr:wsDr xmlns:xdr="' +
  drawingNs +
  'spreadsheetDrawing" xmlns:a="' +
  drawingNs +
  'main" xmlns:r="' +
  office +
  '"><xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>5</xdr:col><xdr:colOff>114300</xdr:colOff><xdr:row>3</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>15</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>16</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Workforce Activity"/>' +
  '<xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>' +
  '</xdr:xfrm><a:graphic><a:graphicData uri="' +
  drawingNs +
  'chart"><c:chart xmlns:c="' +
  drawingNs +
  'chart" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame>' +
  '<xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>';

export function encodeWorkbook(sheets) {
  const chartIndex = sheets.findIndex((sheet) => sheet.chart && sheet.rows.length);
  const files = {};
  const add = (path, xml) => {
    files[path] = strToU8(declaration + xml);
  };
  const relationship = (id, type, target) =>
    '<Relationship Id="' + id + '" Type="' + office + '/' + type + '" Target="' + target + '"/>';
  const rels = (content) =>
    '<Relationships xmlns="' + pkg + '/relationships">' + content + '</Relationships>';
  const override = (path, type) =>
    '<Override PartName="/' +
    path +
    '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.' +
    type +
    '+xml"/>';
  add(
    '[Content_Types].xml',
    '<Types xmlns="' +
      pkg +
      '/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      override('xl/workbook.xml', 'sheet.main') +
      override('xl/styles.xml', 'styles') +
      sheets
        .map((_, i) => override('xl/worksheets/sheet' + (i + 1) + '.xml', 'worksheet'))
        .join('') +
      (chartIndex < 0
        ? ''
        : '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' +
          '<Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>') +
      '</Types>',
  );
  add('_rels/.rels', rels(relationship('rId1', 'officeDocument', 'xl/workbook.xml')));
  add(
    'xl/workbook.xml',
    '<workbook xmlns="' +
      spreadsheet +
      '" xmlns:r="' +
      office +
      '"><bookViews><workbookView/></bookViews><sheets>' +
      sheets
        .map(
          ({ title }, i) =>
            '<sheet name="' +
            xmlText(title) +
            '" sheetId="' +
            (i + 1) +
            '" r:id="rId' +
            (i + 1) +
            '"/>',
        )
        .join('') +
      '</sheets></workbook>',
  );
  add(
    'xl/_rels/workbook.xml.rels',
    rels(
      sheets
        .map((_, i) =>
          relationship('rId' + (i + 1), 'worksheet', 'worksheets/sheet' + (i + 1) + '.xml'),
        )
        .join('') + relationship('rIdStyles', 'styles', 'styles.xml'),
    ),
  );
  add('xl/styles.xml', styles);
  for (const [i, sheet] of sheets.entries())
    add('xl/worksheets/sheet' + (i + 1) + '.xml', worksheet(sheet));
  if (chartIndex >= 0) {
    add(
      'xl/worksheets/_rels/sheet' + (chartIndex + 1) + '.xml.rels',
      rels(relationship('rId1', 'drawing', '../drawings/drawing1.xml')),
    );
    add('xl/drawings/drawing1.xml', drawing);
    add(
      'xl/drawings/_rels/drawing1.xml.rels',
      rels(relationship('rId1', 'chart', '../charts/chart1.xml')),
    );
    add('xl/charts/chart1.xml', chartParts(sheets[chartIndex]));
  }
  return zipSync(files, { level: 6 });
}

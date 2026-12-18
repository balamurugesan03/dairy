import { useState, useEffect, useCallback } from 'react';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';
import {
  Container, Paper, Group, Title, Text, Button, Tabs, Table, ScrollArea,
  Badge, SimpleGrid, Card, LoadingOverlay, Box, Tooltip
} from '@mantine/core';
import {
  IconReceiptTax, IconCalendar, IconRefresh, IconFileSpreadsheet,
  IconArrowUpRight, IconArrowDownLeft, IconListNumbers, IconInfoCircle
} from '@tabler/icons-react';
import { reportAPI } from '../../services/api';
import { message } from '../../utils/toast';
import DateField from '../common/DateField';

// GST Report (Accounts → Reports) — output GST on Cattle Feed / inventory
// sales, input GST on purchases, HSN-wise summary and net GST payable.
// Figures come from GET /reports/gst (backend/controllers/gstReportController.js).

const fmt = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (l, k) => l.sign * (l[k] || 0);

const th = { padding: '7px 8px', fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap', background: '#f1f3f5' };
const num = { textAlign: 'right', fontFamily: 'monospace', whiteSpace: 'nowrap' };

const AMOUNT_COLS = [
  { key: 'taxable', label: 'Taxable Value' },
  { key: 'cgst', label: 'CGST' },
  { key: 'sgst', label: 'SGST' },
  { key: 'igst', label: 'IGST' },
  { key: 'gst', label: 'Total GST' },
  { key: 'total', label: 'Invoice Value' },
];

const LinesTable = ({ lines, total, partyLabel, emptyText }) => (
  <ScrollArea h={460}>
    <Table withColumnBorders highlightOnHover style={{ fontSize: '12px' }}>
      <Table.Thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
        <Table.Tr>
          <Table.Th style={{ ...th, width: 40, textAlign: 'center' }}>#</Table.Th>
          <Table.Th style={th}>Date</Table.Th>
          <Table.Th style={th}>Type</Table.Th>
          <Table.Th style={th}>Bill / Invoice No</Table.Th>
          <Table.Th style={th}>{partyLabel}</Table.Th>
          <Table.Th style={th}>Item</Table.Th>
          <Table.Th style={th}>HSN</Table.Th>
          <Table.Th style={{ ...th, textAlign: 'right' }}>Qty</Table.Th>
          <Table.Th style={{ ...th, textAlign: 'right' }}>GST %</Table.Th>
          {AMOUNT_COLS.map(c => <Table.Th key={c.key} style={{ ...th, textAlign: 'right' }}>{c.label}</Table.Th>)}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {lines.length === 0 ? (
          <Table.Tr><Table.Td colSpan={9 + AMOUNT_COLS.length}><Text c="dimmed" size="sm" ta="center" py="lg">{emptyText}</Text></Table.Td></Table.Tr>
        ) : lines.map((l, i) => (
          <Table.Tr key={i} style={l.sign < 0 ? { background: '#fff5f5' } : undefined}>
            <Table.Td style={{ textAlign: 'center', color: '#868e96' }}>{i + 1}</Table.Td>
            <Table.Td style={{ whiteSpace: 'nowrap' }}>{l.date ? dayjs(l.date).format('DD-MM-YYYY') : '-'}</Table.Td>
            <Table.Td>
              <Badge size="xs" variant="light" color={l.sign < 0 ? 'red' : 'blue'}>{l.kind}</Badge>
              {l.calculated && (
                <Tooltip label="GST worked out from the item's GST % — purchases do not store GST" withArrow>
                  <Text span size="10px" c="orange.7" ml={4}>calc.</Text>
                </Tooltip>
              )}
            </Table.Td>
            <Table.Td>{l.docNo}</Table.Td>
            <Table.Td>{l.party}</Table.Td>
            <Table.Td>{l.itemName}</Table.Td>
            <Table.Td>{l.hsnCode || '-'}</Table.Td>
            <Table.Td style={num}>{fmt(l.quantity)}</Table.Td>
            <Table.Td style={num}>{fmt(l.gstPercent)}</Table.Td>
            {AMOUNT_COLS.map(c => (
              <Table.Td key={c.key} style={{ ...num, color: l.sign < 0 ? '#c92a2a' : undefined }}>{fmt(signed(l, c.key))}</Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
      <Table.Tfoot>
        <Table.Tr style={{ background: '#e7f5ff' }}>
          <Table.Td colSpan={9} style={{ textAlign: 'right' }}><Text size="xs" fw={700}>TOTAL (net of returns)</Text></Table.Td>
          {AMOUNT_COLS.map(c => <Table.Td key={c.key} style={{ ...num, fontWeight: 700 }}>{fmt(total?.[c.key])}</Table.Td>)}
        </Table.Tr>
      </Table.Tfoot>
    </Table>
  </ScrollArea>
);

const HsnTable = ({ title, rows }) => (
  <Box mb="md">
    <Text fw={700} size="sm" mb={6}>{title}</Text>
    <Table withColumnBorders style={{ fontSize: '12px' }}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th style={th}>HSN</Table.Th>
          <Table.Th style={th}>Items</Table.Th>
          <Table.Th style={{ ...th, textAlign: 'right' }}>GST %</Table.Th>
          <Table.Th style={{ ...th, textAlign: 'right' }}>Qty</Table.Th>
          {AMOUNT_COLS.map(c => <Table.Th key={c.key} style={{ ...th, textAlign: 'right' }}>{c.key === 'total' ? 'Total Value' : c.label}</Table.Th>)}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.length === 0 ? (
          <Table.Tr><Table.Td colSpan={4 + AMOUNT_COLS.length}><Text c="dimmed" size="xs" ta="center" py={6}>No entries</Text></Table.Td></Table.Tr>
        ) : rows.map((h, i) => (
          <Table.Tr key={i}>
            <Table.Td>{h.hsnCode}</Table.Td>
            <Table.Td>{h.items}</Table.Td>
            <Table.Td style={num}>{fmt(h.gstPercent)}</Table.Td>
            <Table.Td style={num}>{fmt(h.quantity)}</Table.Td>
            {AMOUNT_COLS.map(c => <Table.Td key={c.key} style={num}>{fmt(h[c.key])}</Table.Td>)}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  </Box>
);

const GSTReport = () => {
  const [fromDate, setFromDate] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [toDate, setToDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('outward');

  const load = useCallback(async (from, to) => {
    if (!from || !to) return;
    if (from > to) { message.error('From date is after To date'); return; }
    setLoading(true);
    try {
      const res = await reportAPI.gstReport({ startDate: from, endDate: to });
      setData(res.data);
    } catch (err) {
      message.error(err.message || 'Failed to load GST report');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(fromDate, toDate); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const exportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();
    const toRows = (lines) => lines.map((l, i) => ({
      '#': i + 1,
      Date: l.date ? dayjs(l.date).format('DD-MM-YYYY') : '',
      Type: l.kind,
      'Bill / Invoice No': l.docNo,
      Party: l.party,
      Item: l.itemName,
      HSN: l.hsnCode,
      Qty: l.quantity,
      'GST %': l.gstPercent,
      ...Object.fromEntries(AMOUNT_COLS.map(c => [c.label, signed(l, c.key)])),
    }));
    const hsnRows = (rows) => rows.map(h => ({
      HSN: h.hsnCode, Items: h.items, 'GST %': h.gstPercent, Qty: h.quantity,
      ...Object.fromEntries(AMOUNT_COLS.map(c => [c.label, h[c.key]])),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(toRows(data.outward)), 'Outward (Sales)');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(toRows(data.inward)), 'Inward (Purchase)');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hsnRows(data.hsnOutward)), 'HSN Outward');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hsnRows(data.hsnInward)), 'HSN Inward');
    XLSX.writeFile(wb, `GST_Report_${fromDate}_to_${toDate}.xlsx`);
  };

  const card = (label, value, color, sub) => (
    <Card withBorder radius="sm" p="sm" style={{ borderLeft: `3px solid var(--mantine-color-${color}-6)` }}>
      <Text size="xs" c="dimmed" fw={500}>{label}</Text>
      <Text size="lg" fw={700} ff="monospace" c={`${color}.8`}>₹ {fmt(value)}</Text>
      {sub && <Text size="10px" c="dimmed">{sub}</Text>}
    </Card>
  );

  return (
    <Container size={1500} py="sm" px="md" pos="relative">
      <LoadingOverlay visible={loading} overlayProps={{ blur: 2 }} />

      <Paper withBorder p="sm" mb="sm" radius="sm">
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <Group gap={8}>
            <IconReceiptTax size={22} color="var(--mantine-color-indigo-6)" />
            <Title order={4}>GST Report</Title>
          </Group>
          <Group gap={8} align="flex-end">
            <DateField label="From" value={fromDate} onChange={(e) => setFromDate(e.target.value)} size="xs"
              leftSection={<IconCalendar size={14} />} styles={{ input: { width: 140 }, root: { width: 'auto' } }} />
            <DateField label="To" value={toDate} onChange={(e) => setToDate(e.target.value)} size="xs"
              leftSection={<IconCalendar size={14} />} styles={{ input: { width: 140 }, root: { width: 'auto' } }} />
            <Button size="xs" leftSection={<IconRefresh size={14} />} onClick={() => load(fromDate, toDate)}>Generate</Button>
            <Button size="xs" variant="light" color="green" leftSection={<IconFileSpreadsheet size={14} />} onClick={exportExcel} disabled={!data}>
              Excel
            </Button>
          </Group>
        </Group>
      </Paper>

      {data && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="sm" mb="sm">
            {card('Output GST (Sales)', data.outwardTotal.gst, 'blue', `Taxable ₹ ${fmt(data.outwardTotal.taxable)}`)}
            {card('Input GST (Purchase)', data.inwardTotal.gst, 'teal', `Taxable ₹ ${fmt(data.inwardTotal.taxable)}`)}
            {card('Net CGST / SGST', data.net.cgst + data.net.sgst, 'grape', `CGST ₹ ${fmt(data.net.cgst)} · SGST ₹ ${fmt(data.net.sgst)}`)}
            {card(data.net.gst >= 0 ? 'Net GST Payable' : 'Net GST Credit', Math.abs(data.net.gst), data.net.gst >= 0 ? 'red' : 'green', 'Output − Input')}
          </SimpleGrid>

          <Paper withBorder radius="sm" p="sm">
            <Tabs value={tab} onChange={setTab}>
              <Tabs.List mb="sm">
                <Tabs.Tab value="outward" leftSection={<IconArrowUpRight size={14} />}>Outward — Sales ({data.outward.length})</Tabs.Tab>
                <Tabs.Tab value="inward" leftSection={<IconArrowDownLeft size={14} />}>Inward — Purchase ({data.inward.length})</Tabs.Tab>
                <Tabs.Tab value="hsn" leftSection={<IconListNumbers size={14} />}>HSN Summary</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="outward">
                <LinesTable lines={data.outward} total={data.outwardTotal} partyLabel="Customer" emptyText="No sales in this period" />
              </Tabs.Panel>
              <Tabs.Panel value="inward">
                <Group gap={4} mb={6}>
                  <IconInfoCircle size={14} color="var(--mantine-color-orange-6)" />
                  <Text size="xs" c="dimmed">Purchase GST is worked out from each item's GST % (Inventory → Items) on Qty × Rate. Purchase returns use their own GST.</Text>
                </Group>
                <LinesTable lines={data.inward} total={data.inwardTotal} partyLabel="Supplier" emptyText="No purchases in this period" />
              </Tabs.Panel>
              <Tabs.Panel value="hsn">
                <HsnTable title="Outward (Sales) — HSN-wise" rows={data.hsnOutward} />
                <HsnTable title="Inward (Purchase) — HSN-wise" rows={data.hsnInward} />
              </Tabs.Panel>
            </Tabs>
          </Paper>
        </>
      )}
    </Container>
  );
};

export default GSTReport;

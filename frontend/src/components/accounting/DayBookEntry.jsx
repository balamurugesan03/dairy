import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import dayjs from 'dayjs';
import {
  Box, Button, Paper, Grid, Text, Group, Title, Badge, Tooltip, Flex,
  Table, ScrollArea, LoadingOverlay, Center, Loader
} from '@mantine/core';
import {
  IconCalendar, IconChevronLeft, IconChevronRight, IconX, IconBook2,
  IconCash, IconArrowsExchange, IconListDetails
} from '@tabler/icons-react';
import { message } from '../../utils/toast';
import { dayBookAPI } from '../../services/api';
import DateField from '../common/DateField';

// Day Book Entry — Cash Book Entry and Adjustment Entry in one screen, for
// societies that want both books in one module. Nothing new is posted here:
//   • Cash       → the Cash Book Entry screen, unchanged (Receipt / Payment vouchers)
//   • Adjustment → the Adjustment Entry screen, unchanged (Journal vouchers, Milk Bill …)
// The date lives in this screen's own header (Back / Date / Next) and drives
// whichever book is open, plus the heading-wise grid at the bottom.
const CashBookEntry = lazy(() => import('./CashBookEntry'));
const JournalVoucher = lazy(() => import('./JournalVoucher'));

const fmtAmt = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtBal = (n) => `${n < 0 ? '- ' : ''}${fmtAmt(Math.abs(n || 0))}`;

// ── Heading order of the bottom grid (client rule) ─────────────────────────
const HEADINGS = [
  { key: 'milkPurchase',    label: 'Milk Purchase' },
  { key: 'milkSales',       label: 'Milk Sales' },
  { key: 'union',           label: 'Union Sales (Milma Union)' },
  { key: 'milkCash',        label: 'Milk Sales — Cash' },
  { key: 'cfPurchase',      label: 'Cattle Feed Purchase' },
  { key: 'cfSales',         label: 'Cattle Feed Sales' },
  { key: 'cfAdvance',       label: 'Cattle Feed Advance' },
  { key: 'cashAdvance',     label: 'Cash Advance' },
  { key: 'loan',            label: 'Farmer Loan Advance' },
  { key: 'producerPayment', label: 'Producer Payment' },
  { key: 'other',           label: 'Other Entries' },
];

// Which heading a Day Book line belongs to. Day Book lines come from the
// Day Book report (same rows, same Cash / Adjustment split), so this screen
// and the report always agree.
const headingOf = (e) => {
  const vt = e.voucherType;
  const name = e.ledgerName || '';
  const narr = e.narration || '';
  const text = `${name} ${narr}`;
  if (vt === 'MilkPurchase' || vt === 'ProducersDue') return 'milkPurchase';
  if (vt === 'MilkCreditSales') return 'milkSales';
  if (vt === 'UnionSales') return 'union';
  if (vt === 'MilkSales') return 'milkCash';
  if (vt === 'InventoryPurchase') return 'cfPurchase';
  if (/payment\s*to\s*producer|producer['’]?s\s*payment/i.test(narr)) return 'producerPayment';
  if (/cattle\s*feed\s*advance|\bcf\s*advance/i.test(text)) return 'cfAdvance';
  if (vt === 'InventorySale' || vt === 'Sales') return 'cfSales';
  if (/loan/i.test(text) && !/employee/i.test(text)) return 'loan';
  if (/cash\s*advance/i.test(text)) return 'cashAdvance';
  if (/producers?['’]?\s*dues?/i.test(name) && (vt === 'Payment' || vt === 'BankTransfer')) return 'producerPayment';
  return 'other';
};

// Same Cash / Adjustment column rule as the Day Book report (DayBook.jsx)
const isAdjustmentLine = (e) => (e.column ? e.column === 'adjustment' : [
  'Journal', 'MilkPurchase', 'MilkCreditSales', 'ProducersDue', 'UnionSales',
  'InventoryPurchase', 'InventorySale', 'BankTransfer'
].includes(e.voucherType));

const groupByHeading = (lines) => {
  const map = new Map();
  lines.forEach(e => {
    const k = headingOf(e);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  });
  return HEADINGS
    .filter(h => map.has(h.key))
    .map(h => ({ ...h, lines: map.get(h.key), total: map.get(h.key).reduce((s, e) => s + (e.amount || 0), 0) }));
};

// ── One side (Receipt / Payment) of the heading-wise grid ──────────────────
const HeadingSide = ({ title, color, groups, leadRow, tailRow, total }) => {
  const head = { padding: '6px 10px', fontSize: '11px', fontWeight: 700 };
  return (
    <Paper withBorder radius="sm" style={{ overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box py={8} style={{ background: color === 'teal' ? '#e6f9e8' : '#ffebee', borderBottom: `2px solid ${color === 'teal' ? '#4caf50' : '#ef5350'}`, textAlign: 'center' }}>
        <Text fw={700} size="sm" tt="uppercase" c={`${color}.8`}>{title}</Text>
      </Box>
      <ScrollArea.Autosize mah={420} style={{ flex: 1 }}>
        <Table withColumnBorders style={{ fontSize: '12px', tableLayout: 'fixed' }}>
          <Table.Thead style={{ background: '#f8f9fa' }}>
            <Table.Tr>
              <Table.Th style={head}>Particulars</Table.Th>
              <Table.Th style={{ ...head, width: 110 }}>Voucher No</Table.Th>
              <Table.Th style={{ ...head, width: 130, textAlign: 'right' }}>Amount (₹)</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {leadRow && (
              <Table.Tr style={{ background: '#f1f8e9' }}>
                <Table.Td colSpan={2}><Text size="xs" fw={700} c="green.9">{leadRow.label}</Text></Table.Td>
                <Table.Td style={{ textAlign: 'right' }}><Text size="xs" fw={700} ff="monospace">{fmtBal(leadRow.amount)}</Text></Table.Td>
              </Table.Tr>
            )}
            {groups.length === 0 && (
              <Table.Tr><Table.Td colSpan={3}><Text size="xs" c="dimmed" ta="center" py={6}>No entries</Text></Table.Td></Table.Tr>
            )}
            {groups.map(g => [
              <Table.Tr key={`h-${g.key}`} style={{ background: '#eef2ff' }}>
                <Table.Td colSpan={2}><Text size="xs" fw={700} c="indigo.8" tt="uppercase">{g.label}</Text></Table.Td>
                <Table.Td style={{ textAlign: 'right' }}><Text size="xs" fw={700} c="indigo.8" ff="monospace">{fmtAmt(g.total)}</Text></Table.Td>
              </Table.Tr>,
              ...g.lines.map((e, i) => {
                const narr = (e.narration || '').replace(/\s*\n\s*/g, ' · ').trim();
                return (
                  <Table.Tr key={`${g.key}-${i}`}>
                    <Table.Td style={{ paddingLeft: 22, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      title={narr ? `${e.ledgerName} (${narr})` : e.ledgerName}>
                      {e.ledgerName || 'Miscellaneous'}
                      {narr && <Text span size="11px" c="dimmed"> ({narr})</Text>}
                    </Table.Td>
                    <Table.Td style={{ fontSize: '11px', color: '#495057', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.voucherNumber || ''}</Table.Td>
                    <Table.Td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{fmtAmt(e.amount)}</Table.Td>
                  </Table.Tr>
                );
              })
            ])}
            {tailRow && (
              <Table.Tr style={{ background: '#f1f8e9' }}>
                <Table.Td colSpan={2}><Text size="xs" fw={700} c="green.9">{tailRow.label}</Text></Table.Td>
                <Table.Td style={{ textAlign: 'right' }}><Text size="xs" fw={700} ff="monospace" c={tailRow.amount < 0 ? 'red.7' : undefined}>{fmtBal(tailRow.amount)}</Text></Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea.Autosize>
      <Flex justify="space-between" align="center" px={12} py={8} style={{ background: '#1e3a8a' }}>
        <Text size="xs" fw={700} c="white">TOTAL</Text>
        <Text size="sm" fw={800} c="white" ff="monospace">₹ {fmtBal(total)}</Text>
      </Flex>
    </Paper>
  );
};

// ── Bottom grid: the day's entries heading-wise, Cash or Adjustment ─────────
const HeadingGrid = ({ date, mode, refreshKey }) => {
  const [day, setDay] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true); // eslint-disable-line react-hooks/set-state-in-effect
    dayBookAPI.get({ startDate: date, endDate: date })
      .then(res => {
        if (!alive) return;
        const d = (res?.data?.dayWiseData || []).find(x => x.date === date);
        setDay({
          receiptSide: d?.receiptSide || [],
          paymentSide: d?.paymentSide || [],
          openingBalance: d ? d.openingBalance : (res?.data?.summary?.openingBalance || 0),
        });
      })
      .catch(err => alive && message.error(err.message || 'Failed to load the day book'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [date, refreshKey]);

  const view = useMemo(() => {
    if (!day) return null;
    const wantAdj = mode === 'adjustment';
    const receipts = day.receiptSide.filter(e => isAdjustmentLine(e) === wantAdj);
    const payments = day.paymentSide.filter(e => isAdjustmentLine(e) === wantAdj);
    const rTotal = receipts.reduce((s, e) => s + (e.amount || 0), 0);
    const pTotal = payments.reduce((s, e) => s + (e.amount || 0), 0);
    const opening = day.openingBalance || 0;
    return {
      receiptGroups: groupByHeading(receipts),
      paymentGroups: groupByHeading(payments),
      rTotal, pTotal, opening,
      closing: opening + rTotal - pTotal,
    };
  }, [day, mode]);

  const isCash = mode === 'cash';
  return (
    <Paper withBorder radius="sm" mt="sm" style={{ overflow: 'hidden', position: 'relative' }}>
      <LoadingOverlay visible={loading} overlayProps={{ blur: 2 }} />
      <Box px="md" py={8} style={{ background: 'linear-gradient(to right, #ede9fe, #f8f7ff)', borderBottom: '2px solid #6d28d9' }}>
        <Group gap={8}>
          <IconListDetails size={16} color="#6d28d9" />
          <Text fw={700} size="sm" c="violet.8" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
            {isCash ? 'Cash' : 'Adjustment'} — Day Book, Heading-wise — {dayjs(date).format('DD-MM-YYYY')}
          </Text>
          <Text size="xs" c="dimmed" ml="auto">Same figures as Accounts → Reports → Day Book ({isCash ? 'Cash' : 'Adjustment'} column)</Text>
        </Group>
      </Box>
      {view && (
        <Grid gutter="sm" p="sm">
          <Grid.Col span={{ base: 12, md: 6 }}>
            <HeadingSide
              title="Receipt"
              color="teal"
              groups={view.receiptGroups}
              leadRow={isCash ? { label: 'OPENING BALANCE', amount: view.opening } : null}
              total={isCash ? view.opening + view.rTotal : view.rTotal}
            />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <HeadingSide
              title="Payment"
              color="red"
              groups={view.paymentGroups}
              tailRow={isCash ? { label: 'CLOSING BALANCE', amount: view.closing } : null}
              total={isCash ? view.pTotal + view.closing : view.pTotal}
            />
          </Grid.Col>
        </Grid>
      )}
    </Paper>
  );
};

// asPopup: opened from the Accounts menu as a MainLayout popup (same model as
// Cash Book Entry); Close goes through onClose.
const DayBookEntry = ({ asPopup = false, onClose }) => {
  const today = dayjs().format('YYYY-MM-DD');
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState('cash'); // Cash is the default book
  const [adjOpened, setAdjOpened] = useState(false); // mount Adjustment on first use, then keep its draft
  const [refreshKey, setRefreshKey] = useState(0);

  const changeDate = useCallback((v) => {
    if (!v) return;
    setDate(v > today ? today : v);
  }, [today]);
  const canGoNext = date < today;
  const shiftDate = (days) => changeDate(dayjs(date).add(days, 'day').format('YYYY-MM-DD'));
  const bump = useCallback(() => setRefreshKey(k => k + 1), []);

  const pickMode = (m) => {
    setMode(m);
    if (m === 'adjustment') setAdjOpened(true);
  };

  const bookProps = { embedded: true, date, onDateChange: changeDate, onChanged: bump };

  return (
    <Box p="sm" style={asPopup ? { background: '#f8fafc', minHeight: '100%' } : { maxWidth: 1500, margin: '0 auto' }}>
      {/* ── Header: Back / Date / Next — Day Book Entry (centre) — Close ── */}
      <Paper withBorder p="sm" mb="sm" radius="sm" style={{ borderColor: '#dee2e6', background: 'linear-gradient(to right, #fafbfc, #ffffff)' }}>
        <Flex align="flex-end" gap="sm" wrap="wrap">
          <Group gap={6} align="flex-end" style={{ flex: 1 }}>
            <Button size="xs" variant="default" leftSection={<IconChevronLeft size={14} />} onClick={() => shiftDate(-1)}
              styles={{ root: { height: 30 } }}>
              Back
            </Button>
            <DateField
              label="Transaction Date"
              value={date}
              max={today}
              onChange={(e) => changeDate(e.target.value)}
              size="xs"
              leftSection={<IconCalendar size={14} />}
              styles={{ input: { fontWeight: 600, fontSize: '13px', width: '150px' }, root: { width: 'auto' } }}
            />
            <Tooltip label="No entries after today" disabled={canGoNext} withArrow>
              <span>
                <Button size="xs" variant="default" rightSection={<IconChevronRight size={14} />} onClick={() => shiftDate(1)}
                  disabled={!canGoNext} styles={{ root: { height: 30 } }}>
                  Next
                </Button>
              </span>
            </Tooltip>
            {date !== today && (
              <Button size="xs" variant="subtle" onClick={() => changeDate(today)} styles={{ root: { height: 30 } }}>Today</Button>
            )}
          </Group>

          <Group gap={8} justify="center" style={{ flex: 1 }}>
            <IconBook2 size={22} color="var(--mantine-color-violet-6)" />
            <Title order={4} c="dark.7" style={{ letterSpacing: '-0.3px' }}>Day Book Entry</Title>
            <Badge variant="light" color="gray" size="sm" radius="sm">{dayjs(date).format('dddd, DD-MM-YYYY')}</Badge>
          </Group>

          <Group gap={6} justify="flex-end" style={{ flex: 1 }}>
            {asPopup && (
              <Button size="xs" variant="light" color="red" leftSection={<IconX size={14} />} onClick={onClose}
                styles={{ root: { height: 30, fontWeight: 700 } }}>
                Close
              </Button>
            )}
          </Group>
        </Flex>
      </Paper>

      {/* ── Book selector: Cash (default) | Adjustment ── */}
      <Paper withBorder p={8} mb="sm" radius="sm" style={{ borderColor: '#dee2e6' }}>
        <Group justify="center" gap="sm">
          <Button
            size="sm"
            radius="sm"
            w={180}
            color="teal"
            variant={mode === 'cash' ? 'filled' : 'default'}
            leftSection={<IconCash size={16} />}
            onClick={() => pickMode('cash')}
          >
            Cash
          </Button>
          <Button
            size="sm"
            radius="sm"
            w={180}
            color="blue"
            variant={mode === 'adjustment' ? 'filled' : 'default'}
            leftSection={<IconArrowsExchange size={16} />}
            onClick={() => pickMode('adjustment')}
          >
            Adjustment
          </Button>
        </Group>
      </Paper>

      {/* ── The book itself — the existing screens, unchanged in behaviour ──
          Both stay mounted once opened, so switching keeps an unsaved draft. */}
      <Suspense fallback={<Center h={200}><Loader /></Center>}>
        <Box style={{ display: mode === 'cash' ? 'block' : 'none' }}>
          <CashBookEntry {...bookProps} />
        </Box>
        {adjOpened && (
          <Box style={{ display: mode === 'adjustment' ? 'block' : 'none' }}>
            <JournalVoucher {...bookProps} />
          </Box>
        )}
      </Suspense>

      {/* ── Heading-wise grid for the open book ── */}
      <HeadingGrid date={date} mode={mode} refreshKey={refreshKey} />
    </Box>
  );
};

export default DayBookEntry;

import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import { WALLET_TX_TYPES } from '../../../constants/enums';
import { useFetch } from '../../../hooks/useFetch';
import { AnimatedNumber } from '../../../motion';
import { palette } from '../../../theme/tokens';
import { formatDate, formatMoney } from '../../../utils/format';
import { walletApi } from '../../wallet/api';
import { Eyebrow, HomeCard } from './HomeCard';

// Sparkline of the balance after each transaction (oldest → newest), 200×56 viewBox
function sparkline(values) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => [
    (index * 200) / (values.length - 1),
    52 - ((value - min) / span) * 44,
  ]);
  const line = points.map((point) => point.map((n) => n.toFixed(1)).join(',')).join(' ');
  return { line, area: `0,56 ${line} 200,56` };
}

/**
 * REQ-89 on the advising student's home: balance, latest movement and a balance sparkline.
 * The whole card is a real link to /wallet, so it works with the keyboard (Tab, Enter) too.
 */
export default function WalletCard({ delay, sx }) {
  const balance = useFetch(() => walletApi.getBalance(), []);
  const history = useFetch(() => walletApi.listTransactions({ limit: 8 }), []);

  const transactions = history.data ?? [];
  const latest = transactions[0];
  const spark = sparkline([...transactions].reverse().map((tx) => tx.balanceAfter));
  const isCredit = latest?.type === WALLET_TX_TYPES.CREDIT;

  return (
    <HomeCard
      delay={delay}
      component={RouterLink}
      to="/wallet"
      whileHover={{ y: -3 }}
      whileFocus={{ y: -3 }}
      sx={{
        p: 3,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        cursor: 'pointer',
        color: 'inherit',
        textDecoration: 'none',
        ...sx,
      }}
    >
      <Eyebrow>Wallet balance</Eyebrow>
      {balance.data ? (
        <Typography
          sx={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 1.15 }}
        >
          <AnimatedNumber value={balance.data.balance} format={(n) => formatMoney(Math.round(n))} />
        </Typography>
      ) : (
        <Skeleton width={160} height={44} />
      )}
      {latest && (
        <Typography
          sx={{ fontSize: 12, fontWeight: 500, color: isCredit ? 'success.main' : 'error.main' }}
        >
          {isCredit ? '+ ' : '− '}
          {formatMoney(latest.amount)} {isCredit ? 'refund' : 'payment'} ·{' '}
          {formatDate(latest.createdAt).replace(/ \d{4}$/, '')}
        </Typography>
      )}
      {spark && (
        <Box
          component="svg"
          viewBox="0 0 200 56"
          preserveAspectRatio="none"
          sx={{ width: '100%', height: 64, mt: 'auto' }}
        >
          <defs>
            <linearGradient id="wallet-spark" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={palette.accent[500]} stopOpacity=".22" />
              <stop offset="1" stopColor={palette.accent[500]} stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.polygon
            points={spark.area}
            fill="url(#wallet-spark)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.6 }}
          />
          <motion.polyline
            points={spark.line}
            fill="none"
            stroke={palette.accent[500]}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, ease: 'easeInOut', delay: 0.5 }}
          />
        </Box>
      )}
      <Typography sx={{ fontSize: 13, color: 'accent.link', mt: spark ? 0 : 'auto' }}>
        View transactions →
      </Typography>
    </HomeCard>
  );
}

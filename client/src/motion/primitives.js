// Motion-enabled MUI building blocks. They accept `sx` like the normal components.
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import TableRow from '@mui/material/TableRow';
import { motion } from 'motion/react';

export const MotionBox = motion.create(Box);
export const MotionCard = motion.create(Card);
export const MotionTableRow = motion.create(TableRow);

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { duration, ease } from '../../../motion';
import { PIPELINE_STAGES } from '../homeData';

/**
 * A segmented bar (each segment grows in, 90ms apart) and one clickable count tile per stage.
 * Clicking a tile opens the student list filtered to that stage's first status.
 */
export default function Pipeline({ students, delay = 0.4 }) {
  const navigate = useNavigate();
  const stages = PIPELINE_STAGES.map((stage) => ({
    ...stage,
    count: students.filter((student) =>
      stage.statuses.includes(student.studentProfile?.workflowStatus),
    ).length,
  })).filter((stage) => stage.count > 0);

  if (!stages.length) return null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      <Box sx={{ display: 'flex', gap: '4px', height: 12 }}>
        {stages.map((stage, index) => (
          <Box
            key={stage.label}
            component={motion.div}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.9, ease: ease.grow, delay: delay + index * 0.09 }}
            sx={{
              flexGrow: stage.count,
              flexBasis: 0,
              borderRadius: '6px',
              bgcolor: stage.color,
              transformOrigin: 'left',
            }}
          />
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {stages.map((stage, index) => (
          <Box
            key={stage.label}
            component={motion.div}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: duration.slow,
              ease: ease.standard,
              delay: delay + index * 0.09,
            }}
            sx={{ flex: '1 1 0', minWidth: 0 }}
          >
            <ButtonBase
              onClick={() => navigate('/students')}
              sx={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 0.25,
                p: '10px 12px',
                borderRadius: '14px',
                border: '1px solid rgba(255,255,255,.9)',
                bgcolor: 'rgba(255,255,255,.45)',
                textAlign: 'left',
                transition: 'transform 250ms cubic-bezier(.3,1.4,.5,1), background-color 200ms',
                '&:hover': { transform: 'translateY(-2px)', bgcolor: 'rgba(255,255,255,.85)' },
              }}
            >
              <Box
                component="span"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  minWidth: 0,
                  width: '100%',
                  fontSize: 11,
                  color: 'text.secondary',
                  whiteSpace: 'nowrap',
                }}
              >
                <Box
                  component="span"
                  sx={{
                    flex: 'none',
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: stage.color,
                  }}
                />
                <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {stage.label}
                </Box>
              </Box>
              <Box
                component="span"
                sx={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.03em' }}
              >
                {stage.count}
              </Box>
            </ButtonBase>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

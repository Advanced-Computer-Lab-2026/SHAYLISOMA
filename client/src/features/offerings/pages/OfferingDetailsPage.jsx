import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import StatusChip from '../../../components/common/StatusChip';
import { offeringsApi } from '../api';
import { coursesApi } from '../../courses/api';
import { academicTermsApi } from '../../academicTerms/api';
import { useFetch } from '../../../hooks/useFetch';

export default function OfferingDetailsPage() {
  const { id } = useParams();
  const [courseInfo, setCourseInfo] = useState(null);
  const [termInfo, setTermInfo] = useState(null);

  const { data: offering, loading, error } = useFetch(() => offeringsApi.getById(id), [id]);

  useEffect(() => {
    if (!offering) return;

    async function resolve() {
      try {
        const courseRes = await coursesApi.getById(offering.course);
        setCourseInfo(courseRes.data);
      } catch (e) {
        console.error('Failed to resolve course', e);
      }

      try {
        const termsRes = await academicTermsApi.list();
        const term = termsRes.data?.find(t => t._id === offering.term);
        setTermInfo(term);
      } catch (e) {
        console.error('Failed to resolve term', e);
      }
    }

    resolve();
  }, [offering]);

  if (loading) return null;
  if (error) return null;
  if (!offering) return null;

  return (
    <PageLayout
      title="Offering details"
      subtitle={`Details for ${courseInfo?.code || offering.course || 'Course'}`}
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings', to: '/course-offerings' }, { label: 'Details' }]}
    >
      <Stack spacing={3}>
        <DetailsCard
          title="General Information"
          items={[
            { label: 'Course', value: courseInfo?.code || offering.course || '—' },
            { label: 'Term', value: termInfo?.name || offering.term || '—' },
            { label: 'Instructors', value: offering.instructors?.join(', ') || '—' },
            {
              label: 'Eligible Groups',
              value: offering.eligibleGroups?.map(g => `${g.major} S${g.semester}`).join(', ') || '—',
            },
            {
              label: 'Publication Status',
              value: <StatusChip status={offering.isPublished ? 'Published' : 'Draft'} />,
            },
          ]}
        />

        <Typography variant="h6" sx={{ mt: 2 }}>Course Slots</Typography>

        {['LECTURE', 'TUTORIAL', 'LAB'].map(type => (
          <Card key={type} sx={{ p: 3, mb: 2 }}>
            <Typography variant="overline" color="text.secondary" sx={{ mb: 2, display: 'block' }}>
              {type} Slots
            </Typography>
            <Grid container spacing={2}>
              {offering.slots?.filter(s => s.type === type).map(slot => (
                <Grid item xs={12} sm={6} md={4} key={slot._id}>
                  <Card variant="outlined" sx={{ p: 2, bgcolor: 'background.paper' }}>
                    <Stack spacing={0.5}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        Group {slot.groupNumber}
                      </Typography>
                      {slot.meetings.map((m, i) => (
                        <Typography key={i} variant="mono" sx={{ fontSize: 12 }}>
                          {m.day} {m.startTime} - {m.endTime} | {m.room || 'No room'}
                        </Typography>
                      ))}
                      <Divider sx={{ my: 1 }} />
                      <Stack direction="row" spacing={2} justifyContent="space-between">
                        <Typography variant="body2" color="text.secondary">
                          Cap: {slot.capacity}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Filled: {slot.assignedCount}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          Free: {slot.remainingCapacity}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Card>
                </Grid>
              ))}
              {offering.slots?.filter(s => s.type === type).length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No {type.toLowerCase()} slots defined.
                </Typography>
              )}
            </Grid>
          </Card>
        ))}
      </Stack>
    </PageLayout>
  );
}

import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import ToastProvider from './components/ToastProvider';
import AuthProvider from './context/AuthProvider';
import { MotionProvider } from './motion';
import AppRoutes from './routes/AppRoutes';
import { theme } from './theme/theme';

const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    ),
  },
]);

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
        <MotionProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </MotionProvider>
      </LocalizationProvider>
    </ThemeProvider>
  );
}

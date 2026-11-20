import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { RouteErrorBoundary, ToastContainer } from './components/ui/Primitives';
import { AppDataProvider } from './data/api-provider';
import { CourseDetailPage } from './pages/app/CourseDetailPage';
import { CoursesPage } from './pages/app/CoursesPage';
import { ExamAttemptPage } from './pages/app/ExamAttemptPage';
import { ExamPreStartPage } from './pages/app/ExamPreStartPage';
import { ExamsListPage } from './pages/app/ExamsListPage';
import { HomePage } from './pages/app/HomePage';
import { LessonViewerPage } from './pages/app/LessonViewerPage';
import { NotificationsPage } from './pages/app/NotificationsPage';
import { PaymentsPage } from './pages/app/PaymentsPage';
import { ProfilePage } from './pages/app/ProfilePage';
import { ResultsPage } from './pages/app/ResultsPage';
import { SubscribePage } from './pages/app/SubscribePage';
import { YearEndReportPage } from './pages/app/YearEndReportPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { LandingPage } from './pages/public/LandingPage';
import { NotFoundPage, PrivacyPage, TermsPage } from './pages/public/LegalPages';
import { LoginPage } from './pages/public/LoginPage';
import { SignupPage } from './pages/public/SignupPage';

export default function App() {
  return (
    <AppDataProvider>
      <BrowserRouter>
        <RouteErrorBoundary>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot" element={<ForgotPasswordPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />

            {/* Protected student routes */}
            <Route path="/app" element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="courses/:courseId" element={<CourseDetailPage />} />
              <Route path="lessons/:lessonId" element={<LessonViewerPage />} />
              <Route path="exams" element={<ExamsListPage />} />
              <Route path="exams/:examId" element={<ExamPreStartPage />} />
              <Route path="exams/:examId/attempt" element={<ExamAttemptPage />} />
              <Route path="results" element={<ResultsPage />} />
              <Route path="subscribe" element={<SubscribePage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="report" element={<YearEndReportPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </RouteErrorBoundary>
        <ToastContainer />
      </BrowserRouter>
    </AppDataProvider>
  );
}

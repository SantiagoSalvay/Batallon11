import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import { LazyMotion, domAnimation } from 'framer-motion';
import { PageBackgroundProvider } from './context/PageBackgroundContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import Home from './pages/Home.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RoleRoute from './components/RoleRoute.jsx';
import MemberRoute from './components/MemberRoute.jsx';
import LEGAL from '../../shared/legal.json';

// Solo la portada viaja en el paquete inicial; el resto se baja al entrar.
const PublicationsPage = lazy(() => import('./pages/PublicationsPage.jsx'));
const StagePage = lazy(() => import('./pages/StagePage.jsx'));
const StagePublicationsPage = lazy(() => import('./pages/StagePublicationsPage.jsx'));
const StageGalleryPage = lazy(() => import('./pages/StageGalleryPage.jsx'));
const GalleryPage = lazy(() => import('./pages/GalleryPage.jsx'));
const LegalPage = lazy(() => import('./pages/LegalPage.jsx'));
const FamilyPage = lazy(() => import('./pages/FamilyPage.jsx'));
const MyDataPage = lazy(() => import('./pages/family/MyDataPage.jsx'));
const FamilyUniformsPage = lazy(() => import('./pages/family/FamilyUniformsPage.jsx'));
const CampsPage = lazy(() => import('./pages/family/CampsPage.jsx'));
const FamilyLayout = lazy(() => import('./layouts/FamilyLayout.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const AccessLayout = lazy(() => import('./layouts/AccessLayout.jsx'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout.jsx'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const PostsAdmin = lazy(() => import('./pages/admin/PostsAdmin.jsx'));
const StagePostsAdmin = lazy(() => import('./pages/admin/StagePostsAdmin.jsx'));
const GalleryAdmin = lazy(() => import('./pages/admin/GalleryAdmin.jsx'));
const StageGalleryAdmin = lazy(() => import('./pages/admin/StageGalleryAdmin.jsx'));
const EventsAdmin = lazy(() => import('./pages/admin/EventsAdmin.jsx'));
const MembersAdmin = lazy(() => import('./pages/admin/MembersAdmin.jsx'));
const ChildrenAdmin = lazy(() => import('./pages/admin/ChildrenAdmin.jsx'));
const VerificationsAdmin = lazy(() => import('./pages/admin/VerificationsAdmin.jsx'));
const AttendanceAdmin = lazy(() => import('./pages/admin/AttendanceAdmin.jsx'));
const UniformsAdmin = lazy(() => import('./pages/admin/UniformsAdmin.jsx'));

const CONTENT = ['ADMIN', 'EDITOR'];
const STAGE_CONTENT = ['ADMIN', 'EDITOR', 'COORDINATOR'];

export default function App() {
  return (
    <LazyMotion features={domAnimation}>
      <PageBackgroundProvider>
        <Suspense fallback={<div className="min-h-screen" />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/publicaciones" element={<PublicationsPage />} />
              <Route path="/galeria" element={<GalleryPage />} />
              <Route path="/etapas/:slug/publicaciones" element={<StagePublicationsPage />} />
              <Route path="/etapas/:slug/galeria" element={<StageGalleryPage />} />
              <Route path="/etapas/:slug" element={<StagePage />} />
              <Route path="/cookies" element={<LegalPage doc="cookies" />} />
              <Route path="/mi-familia" element={<MemberRoute><FamilyLayout /></MemberRoute>}>
                <Route index element={<FamilyPage />} />
                <Route path="mis-datos" element={<MyDataPage />} />
                <Route path="uniformes" element={<FamilyUniformsPage />} />
                <Route path="campamentos" element={<CampsPage />} />
              </Route>
              {LEGAL.registroAbierto && (
                <>
                  <Route path="/privacidad" element={<LegalPage doc="privacidad" />} />
                  <Route path="/terminos" element={<LegalPage doc="terminos" />} />
                  <Route path="/imagenes" element={<LegalPage doc="imagenes" />} />
                </>
              )}
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* AccessLayout elige el formulario: el que sale sigue a la vista durante el cruce. */}
            <Route element={<AccessLayout />}>
              <Route path="/iniciar-sesion" element={null} />
              <Route path="/registro" element={null} />
            </Route>
            <Route path="/p" element={<Navigate to="/iniciar-sesion" replace />} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<RoleRoute allow={STAGE_CONTENT}><Dashboard /></RoleRoute>} />
              <Route path="publicaciones" element={<RoleRoute allow={CONTENT}><PostsAdmin /></RoleRoute>} />
              <Route path="publicaciones-etapa" element={<RoleRoute allow={STAGE_CONTENT}><StagePostsAdmin /></RoleRoute>} />
              <Route path="galeria" element={<RoleRoute allow={CONTENT}><GalleryAdmin /></RoleRoute>} />
              <Route path="galeria-etapa" element={<RoleRoute allow={STAGE_CONTENT}><StageGalleryAdmin /></RoleRoute>} />
              <Route path="eventos" element={<RoleRoute allow={CONTENT}><EventsAdmin /></RoleRoute>} />
              <Route path="registrados" element={<RoleRoute allow={['ADMIN']}><MembersAdmin /></RoleRoute>} />
              <Route path="verificar" element={<RoleRoute allow={['ADMIN']}><VerificationsAdmin /></RoleRoute>} />
              <Route path="chicos" element={<RoleRoute allow={['ADMIN', 'COORDINATOR']}><ChildrenAdmin /></RoleRoute>} />
              <Route path="asistencia" element={<RoleRoute allow={['ADMIN', 'COORDINATOR']}><AttendanceAdmin /></RoleRoute>} />
              <Route path="uniformes" element={<RoleRoute allow={['ADMIN', 'UNIFORMS']}><UniformsAdmin /></RoleRoute>} />
            </Route>

            <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </PageBackgroundProvider>
    </LazyMotion>
  );
}

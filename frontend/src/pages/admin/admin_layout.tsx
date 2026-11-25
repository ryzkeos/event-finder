import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { AuditPage, GraphCheckPage, ReviewsPage, UsersPage } from './moderation_pages';
import { CategoriesPage, TrafficPage } from './settings_pages';
import { DashboardPage } from './dashboard_page';
import { EventFormPage } from './event_form_page';
import { EventsPage } from './events_page';
import { GraphEditorPage } from './graph_editor_page';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/events', label: 'Events' },
  { to: '/admin/graph', label: 'Graph' },
  { to: '/admin/graph_check', label: 'Graph Check' },
  { to: '/admin/traffic', label: 'Traffic' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/audit', label: 'Audit Log' },
];

export default function AdminLayout() {
  return (
    <div className="admin">
      <nav className="tabs admin_tabs" aria-label="Admin Sections">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end}>
            {link.label}
          </NavLink>
        ))}
      </nav>
      <div className="admin_body">
        <Routes>
          <Route index element={<DashboardPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="events/new" element={<EventFormPage />} />
          <Route path="events/:id" element={<EventFormPage />} />
          <Route path="graph" element={<GraphEditorPage />} />
          <Route path="graph_check" element={<GraphCheckPage />} />
          <Route path="traffic" element={<TrafficPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </div>
    </div>
  );
}

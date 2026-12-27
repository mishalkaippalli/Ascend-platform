import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import UserHeader from '../components/user/UserHeader'
import HomePage from '../pages/HomePage'
import ProtectedRoute from '../routes/ProtectedRoute'
import RouteErrorPage from '../routes/RouteErrorPage'
import UserLayout from '../layouts/UserLayout'
import PublisherLayout from '../layouts/PublisherLayout'
import AdminLayout from '../layouts/AdminLayout'
import AdminComingSoonPage from '../pages/admin/AdminComingSoonPage'

function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  const Page = lazy(load)

  return (
    <Suspense fallback={<p role="status" className="p-6 text-center text-secondary">Loading page…</p>}>
      <Page />
    </Suspense>
  )
}

const explorePage = lazyPage(() => import('../pages/user/ExplorePage'))

const routes: RouteObject[] = [
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '/books',
    element: (
      <div className="min-h-screen bg-background text-primary">
        <UserHeader catalogPath="/books" />
        <main>
          {explorePage}
        </main>
      </div>
    ),
  },
  {
    path: '/books/:slug',
    element: lazyPage(() => import('../pages/PublicBookDetailsPage')),
  },

  {
    path: '/signup',
    element: lazyPage(() => import('../pages/auth/SignupPage')),
  },
  {
    path: '/verify-otp',
    element: lazyPage(() => import('../pages/auth/VerifyOtpPage')),
  },
  {
    path: '/login',
    element: lazyPage(() => import('../pages/auth/LoginPage')),
  },
  {
  path: '/forgot-password',
  element: lazyPage(() => import('../pages/auth/ForgotPasswordPage')),
  },
  {
  path: '/verify-reset-otp',
  element: lazyPage(() => import('../pages/auth/VerifyResetOtpPage')),
  },
  {
  path: '/reset-password',
  element: lazyPage(() => import('../pages/auth/ResetPasswordPage')),
  },
  
  {
  path: '/publisher/signup',
  element: lazyPage(() => import('../pages/publisher/PublisherSignupPage')),
  },
  {
    element: <ProtectedRoute allowedRoles={['user']} />,
    children: [
      {
        path: '/my-books/:bookId/read',
        element: lazyPage(() => import('../pages/user/BookReadingPage')),
      },
      {
        element: <UserLayout />,
        children: [
          {
            path: '/explore',
            element: explorePage,
          },
          {
            path: '/profile',
            element: lazyPage(() => import('../pages/user/UserProfilePage')),
          },
          {
            path: '/wishlist',
            element: lazyPage(() => import('../pages/user/WishlistPage')),
          },
          {
            path: '/my-books',
            element: lazyPage(() => import('../pages/user/MyBooksPage')),
          },
          {
            path: '/cart',
            element: lazyPage(() => import('../pages/user/CartPage')),
          },
          {
            path: '/checkout/:orderId',
            element: lazyPage(() => import('../pages/user/CheckoutPage')),
          },
        ],
      },
    ],
  },
  {
    element: <ProtectedRoute allowedRoles={['publisher']} />,
    children: [
      {
        element: <PublisherLayout />,
        children: [
          {
            path: '/publisher/dashboard',
            element: lazyPage(() => import('../pages/publisher/PublisherDashboardPage')),
          },
          {
            path: '/publisher/profile',
            element: lazyPage(() => import('../pages/publisher/PublisherProfilePage')),
          },
          {
            path: '/publisher/books/new',
            element: lazyPage(() => import('../pages/publisher/PublisherCreateBookPage')),
          },
          {
            path: '/publisher/books',
            element: lazyPage(() => import('../pages/publisher/PublisherMyBooksPage')),
          },
          {
            path: '/publisher/books/:bookId',
            element: lazyPage(() => import('../pages/publisher/PublisherBookDetailsPage')),
          },
        ],
      },
    ],
  },
  {
    element: <ProtectedRoute allowedRoles={['admin']} />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            path: '/admin/dashboard',
            element: lazyPage(() => import('../pages/admin/AdminDashboardPage')),
          },
          {
            path: '/admin/users',
            element: lazyPage(() => import('../pages/admin/AdminUsersPage')),
          },
          {
            path: '/admin/users/:userId',
            element: lazyPage(() => import('../pages/admin/AdminUserDetailsPage')),
          },
          {
            path: '/admin/publishers',
            element: lazyPage(() => import('../pages/admin/AdminPublishersPage')),
          },
          {
            path: '/admin/publishers/:publisherId',
            element: lazyPage(() => import('../pages/admin/AdminPublisherDetailsPage')),
          },
          {
            path: '/admin/categories',
            element: lazyPage(() => import('../pages/admin/AdminCategoriesPage')),
          },
          {
            path: '/admin/books',
            element: lazyPage(() => import('../pages/admin/AdminBooksPage')),
          },
          {
            path: '/admin/books/:bookId',
            element: lazyPage(() => import('../pages/admin/AdminBookDetailsPage')),
          },
          // Keep planned features under the same admin access check.
          {
            path: '/admin/reports',
            element: <AdminComingSoonPage title="Reports" />,
          },
          {
            path: '/admin/payments',
            element: <AdminComingSoonPage title="Payments & Payouts" />,
          },
          {
            path: '/admin/notifications',
            element: <AdminComingSoonPage title="Notifications" />,
          },
          {
            path: '/admin/payouts',
            element: <AdminComingSoonPage title="Payouts" />,
          },
          {
            path: '/admin/coupons',
            element: <AdminComingSoonPage title="Coupons" />,
          },
          {
            path: '/admin/settings',
            element: <AdminComingSoonPage title="Settings" />,
          },
          {
            path: '/admin/help',
            element: <AdminComingSoonPage title="Admin Help" />,
          },
          {
            path: '/admin/privacy',
            element: <AdminComingSoonPage title="Privacy" />,
          },
        ],
      },
    ],
  },


]

const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <RouteErrorPage />,
    children: routes,
  },
])

export default router

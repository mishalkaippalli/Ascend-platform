import { createBrowserRouter } from 'react-router-dom'
import UserHeader from '../components/user/UserHeader'
import HomePage from '../pages/HomePage'
import PublicBookDetailsPage from '../pages/PublicBookDetailsPage'
import SignupPage from '../pages/auth/SignupPage'
import VerifyOtpPage from '../pages/auth/VerifyOtpPage'
import LoginPage from '../pages/auth/LoginPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import VerifyResetOtpPage from '../pages/auth/VerifyResetOtpPage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'
import PublisherSignupPage from '../pages/publisher/PublisherSignupPage'
import ProtectedRoute from '../routes/ProtectedRoute'
import UserLayout from '../layouts/UserLayout'
import ExplorePage from '../pages/user/ExplorePage'
import UserProfilePage from '../pages/user/UserProfilePage'
import WishlistPage from '../pages/user/WishlistPage'
import CartPage from '../pages/user/CartPage'
import CheckoutPage from '../pages/user/CheckoutPage'
import PublisherLayout from '../layouts/PublisherLayout'
import PublisherDashboardPage from '../pages/publisher/PublisherDashboardPage'
import AdminLayout from '../layouts/AdminLayout'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import AdminUsersPage from '../pages/admin/AdminUsersPage'
import AdminUserDetailsPage from '../pages/admin/AdminUserDetailsPage'
import AdminPublishersPage from '../pages/admin/AdminPublishersPage'
import AdminPublisherDetailsPage from '../pages/admin/AdminPublisherDetailsPage'
import PublisherProfilePage from '../pages/publisher/PublisherProfilePage'
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage'
import AdminBooksPage from '../pages/admin/AdminBooksPage'
import AdminBookDetailsPage from '../pages/admin/AdminBookDetailsPage'
import AdminComingSoonPage from '../pages/admin/AdminComingSoonPage'
import PublisherCreateBookPage from '../pages/publisher/PublisherCreateBookPage'
import PublisherMyBooksPage from '../pages/publisher/PublisherMyBooksPage'
import PublisherBookDetailsPage from '../pages/publisher/PublisherBookDetailsPage'

const router = createBrowserRouter([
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
          <ExplorePage />
        </main>
      </div>
    ),
  },
  {
    path: '/books/:slug',
    element: <PublicBookDetailsPage />,
  },

  {
    path: '/signup',
    element: <SignupPage />,
  },
  {
    path: '/verify-otp',
    element: <VerifyOtpPage />,
  },
  {
  path: '/login',
  element: <LoginPage />,
  },
  {
  path: '/forgot-password',
  element: <ForgotPasswordPage />,
  },
  {
  path: '/verify-reset-otp',
  element: <VerifyResetOtpPage />,
  },
  {
  path: '/reset-password',
  element: <ResetPasswordPage />,
  },
  
  {
  path: '/publisher/signup',
  element: <PublisherSignupPage />,
  },
  {
    element: <ProtectedRoute allowedRoles={['user']} />,
    children: [
      {
        element: <UserLayout />,
        children: [
          {
            path: '/explore',
            element: <ExplorePage />,
          },
          {
            path: '/profile',
            element: <UserProfilePage />,
          },
          {
            path: '/wishlist',
            element: <WishlistPage />,
          },
          {
            path: '/cart',
            element: <CartPage />,
          },
          {
            path: '/checkout/:orderId',
            element: <CheckoutPage />,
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
            element: <PublisherDashboardPage />,
          },
          {
            path: '/publisher/profile',
            element: <PublisherProfilePage />,
          },
          {
            path: '/publisher/books/new',
            element: <PublisherCreateBookPage />,
          },
          {
            path: '/publisher/books',
            element: <PublisherMyBooksPage />,
          },
          {
            path: '/publisher/books/:bookId',
            element: <PublisherBookDetailsPage />,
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
            element: <AdminDashboardPage />,
          },
          {
            path: '/admin/users',
            element: <AdminUsersPage />,
          },
          {
            path: '/admin/users/:userId',
            element: <AdminUserDetailsPage />,
          },
          {
            path: '/admin/publishers',
            element: <AdminPublishersPage />,
          },
          {
            path: '/admin/publishers/:publisherId',
            element: <AdminPublisherDetailsPage />,
          },
          {
            path: '/admin/categories',
            element: <AdminCategoriesPage />,
          },
          {
            path: '/admin/books',
            element: <AdminBooksPage />,
          },
          {
            path: '/admin/books/:bookId',
            element: <AdminBookDetailsPage />,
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


])

export default router

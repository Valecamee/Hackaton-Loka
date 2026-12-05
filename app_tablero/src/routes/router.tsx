import { Suspense, lazy } from "react";
import { Outlet, createBrowserRouter } from "react-router";
import paths, { rootPaths } from "./paths";

import Splash from "components/loader/Splash";
import PageLoader from "components/loader/PageLoader";
import Signin from "pages/authentication/Signin";
import Signup from "pages/authentication/Signup";
import Error404 from "pages/Error404";

const App = lazy(() => import("App"));
const MainLayout = lazy(() => import("layouts/main-layout"));
const AuthLayout = lazy(() => import("layouts/auth-layout"));
const Dashboard = lazy(() => import("pages/Dashboard"));

const router = createBrowserRouter(
  [
    {
      element: (
        <Suspense fallback={<Splash />}>
          <App />
        </Suspense>
      ),
      children: [
        {
          path: rootPaths.root,
          element: (
            <MainLayout>
              <Suspense fallback={<PageLoader />}>
                <Outlet />
              </Suspense>
            </MainLayout>
          ),
          children: [
            {
              index: true,
              element: <Dashboard />,
            },
          ],
        },
        {
          path: rootPaths.authRoot,
          element: <AuthLayout />,
          children: [
            {
              path: paths.signin,
              element: <Signin />,
            },
            {
              path: paths.signup,
              element: <Signup />,
            },
          ],
        },
        {
          path: "*",
          element: <Error404 />,
        },
      ],
    },
  ],
  {
    basename: import.meta.env.BASE_URL.startsWith("/")
      ? import.meta.env.BASE_URL
      : "/",
  },
);

export default router;

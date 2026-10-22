import { Outlet } from "react-router-dom";

/** Company workspace guard. The platform administrator may also use the company workspace, with no plan limits (enforced in the database). */
export default function CompanyRoute() {
  return <Outlet />;
}

import LoginForm from "../../components/auth/LoginForm"
import { useNavigate } from "react-router-dom"
import "./auth.css"

const LoginPage = () => {
  const navigate = useNavigate()

  return (
    <div className="glass-transparent container container_standard_6xl auth-page-card">
      <h2 className="auth-page-title">ورود به حساب</h2>
      <LoginForm onLoginSuccess={() => navigate("/")} />
    </div>
  )
}

export default LoginPage

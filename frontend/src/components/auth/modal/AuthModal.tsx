import { useId, useRef, useState, type KeyboardEvent } from "react"
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
} from "@heroui/react"
import { CloseButton } from "@/components/ui/iconButtons"
import { useGlassTabIndicator } from "@/components/ui/observeGlassTabIndicator"
import LoginForm from "../LoginForm"
import RegisterForm from "../RegisterForm"
import "./modal.css"

interface AuthModalProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

type AuthTab = "login" | "signup"

const authTabs: { key: AuthTab; label: string }[] = [
  { key: "login", label: "ورود" },
  { key: "signup", label: "ثبت نام" },
]

export const AuthModal = ({ isOpen, onOpenChange }: AuthModalProps) => {
  const [activeTab, setActiveTab] = useState<AuthTab>("login")
  const id = useId()
  const tabRail = useRef<HTMLDivElement>(null)
  useGlassTabIndicator(tabRail, '[aria-selected="true"]', isOpen)
  const moveTabFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: AuthTab
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight":
        next = activeTab === "login" ? "signup" : "login"
        break
      case "Home":
        next = "login"
        break
      case "End":
        next = "signup"
        break
      default:
        return
    }
    event.preventDefault()
    setActiveTab(next)
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-auth-tab="${next}"]`)?.focus()
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="top-center"
      scrollBehavior="inside"
      hideCloseButton
      classNames={{
        wrapper: "modal-wrapper",
        base: "glass-transparent modal_container container_compact_6xl auth-modal-panel",
      }}
      backdrop="blur"
    >
      <ModalContent>
        {(onClose) => (
          <>
            <ModalHeader className="container__header auth-modal-header">
              <span className="auth-modal-title">ورود یا ثبت نام</span>
              <CloseButton
                size="var(--control-height)"
                inset
                aria-label="بستن"
                onClick={onClose}
              />
            </ModalHeader>
            <ModalBody className="container__body container-scroll-viewport container-scroll-pad custom-scrollbar">
              <div ref={tabRail} className="auth-modal-tablist glass-navigation glass-tab-rail glass-navigation__indicator glass-transparent" role="tablist" aria-label="ورود و ثبت نام" onKeyDown={moveTabFocus}>
                {authTabs.map(({ key, label }) => (
                  <button
                    key={key}
                    id={`${id}-${key}-tab`}
                    role="tab"
                    data-auth-tab={key}
                    aria-controls={`${id}-${key}-panel`}
                    aria-selected={activeTab === key}
                    tabIndex={activeTab === key ? 0 : -1}
                    className="auth-modal-tab glass-tab-rail__button glass-navigation__item"
                    onClick={() => setActiveTab(key)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div role="tabpanel" id={`${id}-login-panel`} aria-labelledby={`${id}-login-tab`} hidden={activeTab !== "login"}>
                {activeTab === "login" && <LoginForm onLoginSuccess={onClose} />}
              </div>
              <div role="tabpanel" id={`${id}-signup-panel`} aria-labelledby={`${id}-signup-tab`} hidden={activeTab !== "signup"}>
                {activeTab === "signup" && <RegisterForm onRegisterSuccess={onClose} />}
              </div>
            </ModalBody>
          </>
        )}
      </ModalContent>
    </Modal>
  )
}

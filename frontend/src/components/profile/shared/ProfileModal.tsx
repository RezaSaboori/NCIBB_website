import { Modal, ModalContent, ModalFooter, ModalHeader, type ModalProps } from "@heroui/react"
import type { CSSProperties, Key, ReactNode, Ref } from "react"
import type { ContainerVariant } from "@/components/ui/containerVariant"
import { CloseButton } from "@/components/ui/iconButtons"
import { dialogResizeDuration } from "@/components/ui/motion/motionPresets"
import { useMotionVariants } from "@/components/ui/motion/useMotionVariants"
import { ProfileModalBody } from "./ProfileModalBody"
import "./ProfileModal.css"

type ProfileModalProps = Pick<ModalProps, "isOpen" | "onOpenChange" | "onClose" | "size"> & {
  title: string
  children: ReactNode
  lang?: "fa" | "en"
  footer?: ReactNode
  surface?: "glass" | "glass-transparent"
  variant?: ContainerVariant
  animateSize?: boolean
  bodyKey?: Key
  contentPending?: boolean
  estimatedBodySize?: string
  headerNavigationRef?: Ref<HTMLDivElement>
}

const dialogTimingStyle = {
  "--motion-duration-surface": `${dialogResizeDuration}s`,
} as CSSProperties

export function ProfileModal({
  title,
  children,
  footer,
  lang = "fa",
  surface = "glass-transparent",
  variant = "container_compact_6xl",
  animateSize = false,
  bodyKey,
  contentPending = false,
  estimatedBodySize,
  headerNavigationRef,
  ...props
}: ProfileModalProps) {
  const variants = useMotionVariants("dialog")

  return (
    <Modal {...props} backdrop="opaque" placement="center" scrollBehavior="inside" hideCloseButton
      motionProps={{ variants, initial: false }}
      classNames={{
        wrapper: "profile-modal__viewport",
        backdrop: "profile-modal__backdrop",
        base: `${surface} modal_container ${variant} profile-modal`,
        header: "profile-modal__title",
        body: "container__body container-scroll-viewport profile-modal__body custom-scrollbar scrollbar-inline-start",
        footer: "container__footer profile-modal__footer ui-button-row",
      }}>
      <ModalContent dir={lang === "fa" ? "rtl" : "ltr"} lang={lang} data-motion-surface data-estimated-size={estimatedBodySize ? "true" : undefined}
        style={dialogTimingStyle} className={`ui-surface-enter${headerNavigationRef ? " profile-modal--with-navigation" : ""}`}>
        {(onClose) => (
          <>
            <div className="container__header profile-modal__header">
              <ModalHeader><h2>{title}</h2></ModalHeader>
              <CloseButton size="var(--control-height)" inset className="profile-modal__close"
                aria-label={lang === "fa" ? "بستن" : "Close"} onClick={onClose} />
              {headerNavigationRef && <div className="profile-modal__navigation" ref={headerNavigationRef} />}
            </div>
            <ProfileModalBody resize={animateSize} pending={contentPending} contentKey={bodyKey} estimatedBodySize={estimatedBodySize}>
              {children}
            </ProfileModalBody>
            {footer && <ModalFooter>{footer}</ModalFooter>}
          </>
        )}
      </ModalContent>
    </Modal>
  )
}

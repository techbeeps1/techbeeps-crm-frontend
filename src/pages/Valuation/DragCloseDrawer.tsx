import { Dispatch, ReactNode, SetStateAction, useEffect, useState } from "react";
import useMeasure from "react-use-measure";
import {
  useDragControls,
  useMotionValue,
  useAnimate,
  motion,
} from "framer-motion";
import CloseIcon from "@mui/icons-material/Close";

interface Props {
  open: boolean;
  setOpen: Dispatch<SetStateAction<any>>;
  children?: ReactNode;
}

const DragCloseDrawer = ({ open, setOpen, children }: Props) => {
  const [scope, animate] = useAnimate();
  const [drawerRef, { height }] = useMeasure();
  const [isDesktopOrTablet, setIsDesktopOrTablet] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );

  const y = useMotionValue(0);
  const controls = useDragControls();

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktopOrTablet(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const handleClose = async () => {
    if (isDesktopOrTablet) {
      setOpen(false);
      return;
    }

    if (scope.current) {
      animate(scope.current, {
        opacity: [1, 0],
      });
    }

    const yStart = typeof y.get() === "number" ? y.get() : 0;

    await animate("#drawer", {
      y: [yStart, height],
    });

    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isDesktopOrTablet]);

  if (!open) return null;

  if (isDesktopOrTablet) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        onClick={handleClose}
        className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-[2px] flex items-center justify-center p-4 md:p-6"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-sky-900 shadow-2xl border border-white/15 p-5 md:p-6"
        >
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="absolute right-3.5 top-3.5 z-20 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <CloseIcon fontSize="small" />
          </button>
          <div className="pt-2">{children}</div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      ref={scope}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-neutral-950/40 flex justify-center"
    >
      <motion.div
        id="drawer"
        ref={drawerRef}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: "100%" }}
        animate={{ y: "0%" }}
        transition={{
          ease: "easeInOut",
        }}
        className="absolute max-h-[1000px] bottom-0 h-[97vh] w-full overflow-hidden rounded-t-3xl"
        style={{ y }}
        drag="y"
        dragControls={controls}
        onDragEnd={() => {
          if (y.get() >= 100) {
            handleClose();
          }
        }}
        dragListener={false}
        dragConstraints={{
          top: 0,
          bottom: 0,
        }}
        dragElastic={{
          top: 0,
          bottom: 0.5,
        }}
      >
        <div className="absolute left-0 right-0 top-0 z-10 flex justify-center bg-sky-900 pt-3">
          <button
            type="button"
            aria-label="Drag to close drawer"
            onPointerDown={(e) => {
              controls.start(e);
            }}
            className="h-2 w-20 cursor-grab touch-none rounded-full bg-neutral-300 active:cursor-grabbing"
          ></button>
        </div>
        <div className="relative z-0 h-full overflow-y-auto p-4 pt-9 bg-sky-900">
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default DragCloseDrawer;
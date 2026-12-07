import { NavIcon } from "@/components/common/NavIcon";
import type { NavIconName } from "@/types/navigation";
import styles from "./ModulePlaceholder.module.css";

interface ModulePlaceholderProps {
  title: string;
  description: string;
  icon: NavIconName;
}

export function ModulePlaceholder({
  title,
  description,
  icon,
}: ModulePlaceholderProps) {
  return (
    <section
      className={styles.container}
      aria-label={`${title} module status`}
    >
      <div className={styles.iconWrap} aria-hidden="true">
        <NavIcon name={icon} size={22} strokeWidth={1.75} />
      </div>
      <div className={styles.content}>
        <span className={styles.badge}>Planned Module</span>
        <h2 className={styles.heading}>{title} is coming in a later phase</h2>
        <p className={styles.description}>{description}</p>
        <p className={styles.note}>
          Phase 1 establishes the workspace foundation, navigation, and design
          system. Full functionality for this module will be built in an
          upcoming phase.
        </p>
      </div>
    </section>
  );
}

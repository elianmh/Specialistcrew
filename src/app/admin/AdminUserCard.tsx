"use client";

import { useState } from "react";
import styles from "./admin.module.css";
import { createProject, toggleTask } from "../actions";

export default function AdminUserCard({ user }: { user: any }) {
  const [loading, setLoading] = useState(false);

  const handleCreateProject = async () => {
    setLoading(true);
    await createProject(user.id, "Standard Project Template");
    setLoading(false);
  };

  const handleToggle = async (taskId: string, currentState: boolean) => {
    await toggleTask(taskId, !currentState);
  };

  return (
    <div className={styles.userCard}>
      <div className={styles.userCardHeader}>
        <div className={styles.userAvatar}>{user.name ? user.name.charAt(0).toUpperCase() : "?"}</div>
        <div className={styles.userInfo}>
          <h3>{user.name || "Anonymous User"}</h3>
          <p className={styles.userEmail}>{user.email || "No email"}</p>
        </div>
      </div>
      
      <div className={styles.userStats}>
        <div className={styles.badge}>
          <span>💡 Ideas:</span> <strong>{user.chats.length}</strong>
        </div>
        <div className={styles.badge}>
          <span>📁 Projects:</span> <strong>{user.projects.length}</strong>
        </div>
      </div>

      <div className={styles.projectsSection}>
        {user.projects.length === 0 ? (
          <button 
            className={styles.createProjectBtn} 
            onClick={handleCreateProject}
            disabled={loading}
          >
            {loading ? "Initializing..." : "+ Create Project"}
          </button>
        ) : (
          <div className={styles.projectList}>
            {user.projects.map((proj: any) => (
              <div key={proj.id} className={styles.projectBox}>
                <div className={styles.projectHeader}>
                  <h4>{proj.title || proj.name || "Unnamed Project"}</h4>
                  <span className={styles.statusDot}></span>
                </div>
                <div className={styles.taskList}>
                  {proj.tasks.map((task: any) => (
                    <label key={task.id} className={styles.taskItem}>
                      <input 
                        type="checkbox" 
                        className={styles.taskCheckbox}
                        checked={task.completed} 
                        onChange={() => handleToggle(task.id, task.completed)} 
                      />
                      <span className={task.completed ? styles.taskDone : ""}>{task.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { v1 } from "@std/uuid";
import { select, Separator } from "@inquirer/prompts";

interface Task {
  id: string;
  name: string;
  done: boolean;
}

const kv = await Deno.openKv();

const addToDo = async (name: string): Promise<string> => {
  const id = v1.generate();
  const task: Task = {
    id,
    name,
    done: false,
  };

  await kv.set(["tasks", id], task);

  return id;
};

const getATask = async (id: string): Promise<Task | null> => {
  const record = await kv.get<Task>(["tasks", id]);
  if (!record) {
    return null;
  }

  return record.value;
};

const markATaskComplete = async (id: string) => {
  const task = await getATask(id);
  if (!task) {
    return;
  }

  const updatedTask = Object.assign(task, { done: true });
  await kv.set(["tasks", id], updatedTask);
};

const getAllTasks = async (): Promise<Task[]> => {
  const tasks = kv.list<Task>({ prefix: ["tasks"] });
  const result: Task[] = [];
  for await (const record of tasks) {
    result.push(record.value);
  }

  return result;
};

console.log("Your tasks");
const tasks = await getAllTasks();

for (const task of tasks) {
  console.log(`${task.name} - ${task.done ? "DONE" : "TODO"}`);
}
console.log("");

const whatNext = await select<"Add" | "Mark Done" | "Quit">({
  message: "What do you want to do next?",
  choices: ["Add", "Mark Done", "Quit"],
});

if (whatNext == "Add") {
  const taskName = prompt("Task name? ");
  if (!taskName) {
    Deno.exit(0);
  }

  await addToDo(taskName);
}

if (whatNext == "Mark Done") {
  const tasksForChoices = tasks.filter((t) => !t.done).map((t) => {
    return {
      name: t.name,
      value: t.id,
    };
  });

  const taskToMarkDone = await select<string | null>({
    message: "Task to mark as done",
    choices: [...tasksForChoices, new Separator(), {
      name: "[ Mark None ]",
      value: null,
    }],
  });

  if (taskToMarkDone) {
    await markATaskComplete(taskToMarkDone);
  }
}

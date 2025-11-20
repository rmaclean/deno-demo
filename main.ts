import { v1 } from "@std/uuid";
import { Hono } from "@hono/hono";

interface Task {
  id: string;
  name: string;
  done: boolean;
}

const addToDo = async (name: string): Promise<string> => {
  const kv = await Deno.openKv();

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
  const kv = await Deno.openKv();

  const record = await kv.get<Task>(["tasks", id]);
  if (!record) {
    return null;
  }

  return record.value;
};

const markATaskComplete = async (id: string) => {
  const kv = await Deno.openKv();

  const task = await getATask(id);
  if (!task) {
    return;
  }

  const updatedTask = Object.assign(task, { done: true });
  await kv.set(["tasks", id], updatedTask);
};

const getAllTasks = async (): Promise<Task[]> => {
  const kv = await Deno.openKv();

  const tasks = kv.list<Task>({ prefix: ["tasks"] });
  const result: Task[] = [];
  for await (const record of tasks) {
    result.push(record.value);
  }

  return result;
};

const app = new Hono();

app.get("/", async (c) => c.json(await getAllTasks()));

app.post("/", async (c) => {
  const body = await c.req.json();
  const id = await addToDo(body.title);
  return c.text(id, 201);
});

app.get("/:id", async (c) => {
  const id = c.req.param("id");
  const task = await getATask(id);
  if (!task) {
    return c.status(404);
  }

  return c.json(task);
});

app.put("/:id", async (c) => {
  const id = c.req.param("id");
  const task = await getATask(id);
  if (!task) {
    return c.status(404);
  }

  await markATaskComplete(id);
  c.status(204);
  return c.body(null);
});

Deno.serve(app.fetch);
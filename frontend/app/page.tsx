import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/*
 * P5a Task 1 scaffold placeholder. This page exists only to verify the warm
 * design system renders end-to-end (tokens + base shadcn components). It is
 * NOT a real screen — the SMS login page (Task 3) and the protected app shell
 * (Task 4) will replace it.
 */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <header className="mb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            <span aria-hidden className="size-1.5 rounded-full bg-primary" />
            宝宝辅食
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
            为宝宝的每一口用心
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            温暖、可信、不冰冷 —— 设计系统已就绪。
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>设计系统预览</CardTitle>
            <CardDescription>
              这是一张占位卡片，用来确认暖色主题与基础组件正常工作。
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Label htmlFor="demo">手机号</Label>
            <Input id="demo" type="tel" inputMode="tel" placeholder="请输入手机号" />
          </CardContent>
          <CardFooter className="gap-2">
            <Button size="lg" className="flex-1">
              主操作
            </Button>
            <Button size="lg" variant="secondary">
              次操作
            </Button>
          </CardFooter>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          脚手架占位页 · 登录页将在 Task 3 实现
        </p>
      </div>
    </main>
  );
}

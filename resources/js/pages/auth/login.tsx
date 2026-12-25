import AuthenticatedSessionController from '@/actions/App/Http/Controllers/Auth/AuthenticatedSessionController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Form, Head } from '@inertiajs/react';

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status }: LoginProps) {
    return (
        <>
            <Head title="Grazing Box PH — Internal Login" />

            {/* Full-screen warm cream canvas matching the editorial aesthetic */}
            <div className="min-h-screen w-full bg-[#FBF4E2] text-[#21150F] flex items-center justify-center p-6 md:p-12 font-sans selection:bg-[#A64A21] selection:text-[#FBF4E2]">
                <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20 items-center">

                    {/* Left Side: Grazing Box PH Brand Block / Logo */}
                    <div className="flex flex-col items-center justify-center">
                        <div className="w-full max-w-[340px] flex flex-col items-center">
                            {/* Replace src with your actual Grazing Box PH logo */}
                            <img
                                src="/image/logo.png"
                                alt="Grazing Box PH"
                                className="w-full h-auto object-contain"
                                onError={(e) => {
                                    // Fallback framed wordmark if image path isn't set up yet
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                }}
                            />
                            {/* Framed editorial fallback matching the retro print style */}
                            <div className="hidden w-full border-[3px] border-[#21150F] p-8 flex flex-col items-center justify-center text-center">
                                <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#A64A21] mb-4">
                                    Curated Charcuterie
                                </span>
                                <span className="text-4xl font-black tracking-[0.1em] uppercase leading-none text-[#21150F]">
                                    Grazing
                                    <br />
                                    Box
                                </span>
                                <div className="my-5 h-[3px] w-16 bg-[#A64A21]" />
                                <span className="text-xl font-extrabold tracking-[0.35em] uppercase text-[#21150F]">
                                    PH
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Right Side: Internal Login Form */}
                    <div className="w-full max-w-sm mx-auto md:mx-0">
                        <div className="mb-8 text-center md:text-left">
                            <h1 className="text-2xl md:text-4xl font-extrabold tracking-[0.12em] uppercase leading-tight text-[#21150F]">
                                Grazing Box PH
                                {/* <br />
                                Staff Portal */}
                            </h1>
                            {/* <p className="mt-2 text-xs font-bold tracking-[0.2em] uppercase text-[#A64A21]">
                                Grazing Box PH • Authorized Only
                            </p> */}
                        </div>

                        {status && (
                            <div className="mb-6 border-2 border-[#A64A21] bg-[#A64A21]/10 px-4 py-3 text-center text-sm font-semibold text-[#A64A21]">
                                {status}
                            </div>
                        )}

                        <Form
                            {...AuthenticatedSessionController.store.form()}
                            resetOnSuccess={['password']}
                            className="flex flex-col gap-5"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-5">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="email"
                                                className="text-xs font-bold uppercase tracking-[0.15em] text-[#21150F]"
                                            >
                                                Email address
                                            </Label>
                                            <Input
                                                id="email"
                                                type="email"
                                                name="email"
                                                required
                                                autoFocus
                                                tabIndex={1}
                                                autoComplete="email"
                                                placeholder="staff@grazingboxph.com"
                                                className="h-12 rounded-none border-2 border-[#21150F] bg-[#FBF4E2] px-4 text-[#21150F] placeholder:text-[#21150F]/40 focus-visible:ring-0 focus-visible:border-[#A64A21] transition-colors"
                                            />
                                            <InputError message={errors.email} className="text-[#A64A21] font-medium" />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="password"
                                                className="text-xs font-bold uppercase tracking-[0.15em] text-[#21150F]"
                                            >
                                                Password
                                            </Label>
                                            <Input
                                                id="password"
                                                type="password"
                                                name="password"
                                                required
                                                tabIndex={2}
                                                autoComplete="current-password"
                                                placeholder="••••••••"
                                                className="h-12 rounded-none border-2 border-[#21150F] bg-[#FBF4E2] px-4 text-[#21150F] placeholder:text-[#21150F]/40 focus-visible:ring-0 focus-visible:border-[#A64A21] transition-colors"
                                            />
                                            <InputError message={errors.password} className="text-[#A64A21] font-medium" />
                                        </div>

                                        <div className="flex items-center space-x-3 pt-1">
                                            <Checkbox
                                                id="remember"
                                                name="remember"
                                                tabIndex={3}
                                                className="rounded-none border-2 border-[#21150F] data-[state=checked]:bg-[#A64A21] data-[state=checked]:border-[#A64A21] data-[state=checked]:text-[#FBF4E2]"
                                            />
                                            <Label
                                                htmlFor="remember"
                                                className="text-xs font-bold uppercase tracking-[0.1em] text-[#21150F] cursor-pointer"
                                            >
                                                Remember me
                                            </Label>
                                        </div>

                                        {/* Thick-bordered ghost button matching the reference */}
                                        <Button
                                            type="submit"
                                            tabIndex={4}
                                            disabled={processing}
                                            data-test="login-button"
                                            className="mt-2 h-12 w-full rounded-none border-[3px] border-[#A64A21] bg-transparent text-[#A64A21] font-extrabold uppercase tracking-[0.2em] hover:bg-[#A64A21] hover:text-[#FBF4E2] transition-colors shadow-none"
                                        >
                                            {processing && <Spinner className="mr-2" />}
                                            Log in
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    </div>
                </div>
            </div>
        </>
    );
}
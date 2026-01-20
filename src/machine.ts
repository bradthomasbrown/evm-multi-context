import { createMachine } from "@bradthomasbrown/machine/a06785";
import { createMachine as _242251_ } from "@bradthomasbrown/machine/6873f5";
import type { Context as _67959f_ } from "@bradthomasbrown/evm-single-context/types";
import { getStateValue } from "@bradthomasbrown/evm-single-context/lib";
import { SingleContextMachine } from "@bradthomasbrown/evm-single-context";


type Context = {
    mstack: Array<InstanceType<typeof SingleContextMachine>>
};


function collapseStateDiffs(states:_67959f_["states"]) {

    const pop = states.pop()!;
    const top = states.at(-1)!;
    

    if (pop.accounts) {
        if (top.accounts === null) top.accounts = pop.accounts;
        else for (const [key, value] of pop.accounts!) top.accounts!.set(key, value);
    }

    if (states.length > 2) {
        if (top.transientStorage === null && pop.transientStorage !== null) top.transientStorage = new Map();
        if (pop.transientStorage !== null) {
            for (const [address, storageMap] of pop.transientStorage) {
                for (const [slot, value] of storageMap) {
                    if (top.transientStorage!.has(address) === false) top.transientStorage!.set(address, storageMap);
                    else top.transientStorage!.get(address)!.set(slot, value);
                }
            }
        }
    }

    if (top.storage === null && pop.storage !== null) top.storage = new Map();
    if (pop.storage !== null) {
        for (const [address, storageMap] of pop.storage) {
            for (const [slot, value] of storageMap) {
                if (top.storage!.has(address) === false) top.storage!.set(address, storageMap);
                else top.storage!.get(address)!.set(slot, value);
            }
        }
    }

}

function initialize(context:Context) {

    const _8e_ = context.mstack.at(0)!;
    const _0f_ = _8e_.context;
    _8e_.initialize();

    let g0_data = 0n;
    if (_0f_.calldata !== null)
        for (const byte of new Uint8Array(_0f_.calldata))
            g0_data += byte === 0 ? 4n : 16n;
    let g0_create = 0n;
    if (_0f_.to === null) {
        const codeBytes = new Uint8Array(_0f_.calldata!)
        g0_create += 32000n;
        g0_create += 2n * BigInt((codeBytes.byteLength + 0x1f & ~0x1f) >> 5);
    }
    const g0_transaction = 21000n;
    const g0 = g0_data + g0_create + g0_transaction;
    _0f_.gas -= g0;

}

function execute(context:Context, debug:boolean=false) {

    const machine = context.mstack.at(-1)!
    machine.step();

    // if the machine is blocked and has an incomplete subcontext
    // but is not a delegatecall nor a self-call
    if (
            machine.context.blocked
        &&  machine.context.subcontext!.reverted === null
    ) {
        if (machine.context.subcontext!.code === null) {
            if (
                    machine.context.subcontext!.value != 0n
                && !machine.context.subcontext!.delegatecall
                &&  machine.context.subcontext!.sender != machine.context.subcontext!.address
            ) {
                // console.log(`transferring ${machine.context.subcontext!.value} from ${machine.context.subcontext!.sender} to ${machine.context.subcontext!.address}`);
                const senderAccount = getStateValue(machine.context.states, null, "accounts", [machine.context.subcontext!.sender]);
                const account = getStateValue(machine.context.states, null, "accounts", [machine.context.subcontext!.address!]);
                if (machine.context.states.at(-1)!.accounts === null) machine.context.states.at(-1)!.accounts = new Map();
                if (machine.context.states.at(-1)!.accounts!.has(machine.context.sender)) {
                    machine.context.states.at(-1)!.accounts!.get(machine.context.sender)!.balance -= machine.context.value;
                } else {
                    machine.context.states.at(-1)!.accounts!.set(machine.context.subcontext!.sender, {
                        nonce: senderAccount!.nonce,
                        balance: senderAccount!.balance - machine.context.subcontext!.value,
                        code: senderAccount!.code
                    });
                }
                if (machine.context.states.at(-1)!.accounts!.has(machine.context.subcontext!.address!)) {
                    machine.context.states.at(-1)!.accounts!.get(machine.context.subcontext!.address!)!.balance += machine.context.subcontext!.value;
                } else {
                    machine.context.states.at(-1)!.accounts!.set(machine.context.subcontext!.address!, {
                        nonce: account === null ? 0n : account.nonce,
                        balance: (account === null ? 0n : account.balance) + machine.context.subcontext!.value,
                        code: account === null ? null : account.code
                    });
                }
            }
            machine.context.subcontext!.reverted = false;
        } else {
            const newMachine = new SingleContextMachine(machine.context.subcontext!);
            newMachine.initialize();
            context.mstack.push(newMachine);
        }
        return;
    }
    
    // if the machine is complete
    if (machine.context.reverted !== null) {
    
        let machine:null|typeof context["mstack"][number] = null;
        if (context.mstack.length > 1) machine = context.mstack.pop()!;
        else machine = context.mstack.at(0)!;

        // handling for a successful deployment context
        if (
               machine.context.returndata !== null
            && machine.context.reverted === false
            && machine.context.to === null
        ) { 
            const C_deposit = 200n * BigInt(machine.context.returndata!.byteLength);
            machine.context.gas -= C_deposit
            const state = machine.context.states.at(0)!;
            if (state.accounts === null) state.accounts = new Map();
            state.accounts.set(machine.context.address!, { nonce: 1n, balance: machine.context.value, code: machine.context.returndata });
        }

        // ergonomically, might want a states property for the multi-context
        // so we don't have to peek into a machine on the machine stack
        if (machine.context.reverted === false) collapseStateDiffs(context.mstack.at(0)!.context.states);
        else context.mstack.at(0)!.context.states.pop();
        return;
    }

}

function continuePredicate(context:Context) {
    // console.dir(context, { depth:Infinity });
    return context.mstack.at(-1)!.continue();
}

const MultiContextMachine = createMachine(
    execute,
    continuePredicate,
    initialize
);

export type { Context };
export { MultiContextMachine };
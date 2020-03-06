// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Fieldwork is ReentrancyGuard {
    address public immutable grower;
    address public immutable oracle;
    struct Farm { uint target; uint raised; uint close; uint released; uint support; bool failed; }
    mapping(uint=>Farm) public farms;
    mapping(uint=>mapping(address=>uint)) public stake;
    mapping(uint=>mapping(address=>uint)) public lastVote;
    mapping(address=>uint) public credit;
    uint public total;
    uint public escrow;
    event Changed(uint indexed farm,address indexed actor,string action,uint units);

    constructor(address weather) {
        require(weather!=address(0) && weather!=msg.sender);
        grower=msg.sender;oracle=weather;
    }
    function open(uint target) external {
        require(msg.sender==grower && target>=2 && target<=1000000 && target%2==0);
        farms[++total]=Farm(target,0,block.timestamp+120,0,0,false);
        emit Changed(total,msg.sender,"open",target);
    }
    function active(uint id) internal view returns(Farm storage f) {
        f=farms[id];
        require(f.target!=0 && !f.failed && f.released<2);
    }
    function back(uint id) external payable {
        Farm storage f=active(id);
        require(msg.sender!=grower && msg.sender!=oracle && block.timestamp<f.close);
        require(msg.value>0 && msg.value%2==0 && f.raised+msg.value<=f.target);
        stake[id][msg.sender]+=msg.value;
        f.raised+=msg.value;
        escrow+=msg.value;
        emit Changed(id,msg.sender,"back",msg.value);
    }
    function vote(uint id,bool yes) external {
        Farm storage f=active(id);
        require(f.raised==f.target && block.timestamp>=f.close && block.timestamp<f.close+90*(f.released+1));
        uint weight=stake[id][msg.sender];
        require(weight>0 && lastVote[id][msg.sender]<=f.released);
        lastVote[id][msg.sender]=f.released+1;
        if(yes) f.support+=weight;
        emit Changed(id,msg.sender,yes?"yes":"no",weight);
    }
    function settle(uint id) external {
        Farm storage f=active(id);
        require(block.timestamp>=f.close);
        if(f.raised==f.target){
            require(block.timestamp>=f.close+90*(f.released+1));
            if(f.support>f.target/2){
                f.released++;
                f.support=0;
                uint amount=f.target/2;
                credit[grower]+=amount;
                escrow-=amount;
                emit Changed(id,msg.sender,"release",amount);
                return;
            }
        }
        f.failed=true;
        emit Changed(id,msg.sender,"failed",0);
    }
    function storm(uint id) external {
        require(msg.sender==oracle);
        Farm storage f=active(id);
        f.failed=true;
        emit Changed(id,msg.sender,"storm",0);
    }
    function refund(uint id) external {
        Farm storage f=farms[id];
        uint amount=stake[id][msg.sender];
        require(f.failed && amount>0);
        if(f.released==1) amount/=2;
        stake[id][msg.sender]=0;
        escrow-=amount;
        credit[msg.sender]+=amount;
        emit Changed(id,msg.sender,"refund",amount);
    }
    function withdraw() external nonReentrant {
        uint amount=credit[msg.sender];
        require(amount>0);
        credit[msg.sender]=0;
        (bool ok,)=payable(msg.sender).call{value:amount}("");
        require(ok);
        emit Changed(0,msg.sender,"withdraw",amount);
    }
}
